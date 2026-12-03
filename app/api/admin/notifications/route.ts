import {env} from "cloudflare:workers";
import {requireAdminApi, unauthorized, auditAdminEvent} from "../../../../lib/admin-auth";
import {readBoundedRequestBody} from "../../../../lib/http-security";
import {sendFcmMessage} from "../../../../lib/fcm";
import {acquireJobLock, releaseJobLock} from "../../../../lib/operational-guards";

export const dynamic = "force-dynamic";
const destinations = ["/", "/2-digit", "/my-tickets"];
const pageSize = 20;
type Campaign = {
  id: string; title: string; body: string; target: "all" | "web" | "android";
  link: string | null; image_url: string | null; status: string;
  sent_count: number; failed_count: number; created_at: string; delivery_cursor: string;
};

export async function GET(request: Request) {
  if (!await requireAdminApi(request)) return unauthorized();
  const [campaigns, counts] = await Promise.all([
    env.DB.prepare("SELECT id,title,body,target,link,image_url,status,sent_count,failed_count,created_at,sent_at FROM v3_push_campaigns ORDER BY created_at DESC LIMIT 50").all<{results: Campaign[]}>(),
    env.DB.prepare("SELECT platform,COUNT(*) AS count FROM v3_push_devices WHERE active=1 GROUP BY platform").all<{results: {platform:string;count:number}[]}>(),
  ]);
  return Response.json({campaigns: campaigns.results ?? [], devices: counts.results ?? []}, {headers: {"Cache-Control": "no-store"}});
}

export async function POST(request: Request) {
  if (!await requireAdminApi(request)) return unauthorized();
  if (!env.FCM_SERVICE_ACCOUNT_JSON) return Response.json({error: "FCM server secret is missing."}, {status: 503});
  const parsed = await readBoundedRequestBody(request, {maxBytes: 4096});
  if (parsed.response) return parsed.response;
  let x: Record<string, unknown>;
  try { x = JSON.parse(parsed.body); } catch { return Response.json({error: "Invalid JSON"}, {status: 400}); }

  if (typeof x?.campaignId === "string" && /^[0-9a-f-]{36}$/.test(x.campaignId)) {
    return deliverPage(x.campaignId);
  }

  const title = typeof x?.title === "string" ? x.title.trim() : "";
  const body = typeof x?.body === "string" ? x.body.trim() : "";
  const target = x?.target;
  if (!title || title.length > 100 || !body || body.length > 300 || !(target === "all" || target === "web" || target === "android")) {
    return Response.json({error: "Enter a title, message, and valid audience."}, {status: 400});
  }
  const link = typeof x.link === "string" && destinations.includes(x.link) ? x.link : "/";
  let imageUrl: string | null = null;
  if (x.imageUrl) {
    try {
      if (typeof x.imageUrl !== "string" || x.imageUrl.length > 2048) throw new Error();
      const image = new URL(x.imageUrl);
      if (image.protocol !== "https:" || image.username || image.password) throw new Error();
      imageUrl = image.href;
    } catch {
      return Response.json({error: "Enter a valid HTTPS image URL."}, {status: 400});
    }
  }
  const id = crypto.randomUUID();
  await env.DB.prepare(`
    INSERT INTO v3_push_campaigns(id,title,body,target,link,image_url,status,created_at)
    VALUES(?,?,?,?,?,?,'queued',?)
  `).bind(id,title,body,target,link,imageUrl,new Date().toISOString()).run();
  return Response.json({id, status: "queued", sent: 0, failed: 0}, {status: 201});
}

async function deliverPage(id: string) {
  const key = `push-campaign:${id}`;
  const owner = await acquireJobLock(key);
  if (!owner) return Response.json({error: "This campaign is already being processed."}, {status: 409});
  try {
    const campaign = await env.DB.prepare("SELECT * FROM v3_push_campaigns WHERE id=?").bind(id).first<Campaign>();
    if (!campaign) return Response.json({error: "Campaign not found."}, {status: 404});
    if (campaign.status !== "queued") {
      return Response.json({id,status:campaign.status,sent:campaign.sent_count,failed:campaign.failed_count});
    }
    const rows = await env.DB.prepare(`
      SELECT id,token,platform FROM v3_push_devices
      WHERE active=1 AND id>? AND created_at<=? AND (?='all' OR platform=?)
      ORDER BY id LIMIT ?
    `).bind(campaign.delivery_cursor,campaign.created_at,campaign.target,campaign.target,pageSize+1)
      .all<{results:{id:string;token:string;platform:"web"|"android"}[]}>();
    const devices = (rows.results ?? []).slice(0,pageSize);
    const results = await Promise.all(devices.map(async device => {
      try {
        const result = await sendFcmMessage({
          platform: device.platform, token: device.token, title: campaign.title, body: campaign.body,
          link: campaign.link ?? "/", imageUrl: campaign.image_url, campaignId: id,
        });
        return {device,result};
      } catch {
        return {device,result:{ok:false as const,invalidToken:false}};
      }
    }));
    const sent = campaign.sent_count + results.filter(item=>item.result.ok).length;
    const failed = campaign.failed_count + results.filter(item=>!item.result.ok).length;
    const more = (rows.results?.length ?? 0)>pageSize;
    const status = more ? "queued" : sent && failed ? "partial" : sent ? "sent" : failed ? "failed" : "no_subscribers";
    await env.DB.batch([
      env.DB.prepare("UPDATE v3_push_campaigns SET status=?,sent_count=?,failed_count=?,delivery_cursor=?,sent_at=? WHERE id=?")
        .bind(status,sent,failed,devices.at(-1)?.id??campaign.delivery_cursor,more?null:new Date().toISOString(),id),
      ...results.filter(item=>!item.result.ok&&item.result.invalidToken).map(({device})=>
        env.DB.prepare("DELETE FROM v3_push_devices WHERE id=? AND token=?").bind(device.id,device.token)),
    ]);
    if (!more) await auditAdminEvent("primary","notification.sent",{campaignId:id,target:campaign.target,sent,failed}).catch(()=>{});
    return Response.json({id,status,sent,failed},{headers:{"Cache-Control":"no-store"}});
  } finally {
    await releaseJobLock(key, owner);
  }
}
