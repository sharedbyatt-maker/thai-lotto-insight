import {env} from "cloudflare:workers";
export const dynamic="force-dynamic";
export async function GET(){
 const row=await env.DB.prepare("SELECT api_key,auth_domain,project_id,storage_bucket,messaging_sender_id,app_id,vapid_key FROM v3_push_settings WHERE id=1").first<Record<string,string|null>>();
 const firebase={apiKey:row?.api_key??"",authDomain:row?.auth_domain??"",projectId:row?.project_id??"",storageBucket:row?.storage_bucket??"",messagingSenderId:row?.messaging_sender_id??"",appId:row?.app_id??""};
 const enabled=!!(firebase.apiKey&&firebase.projectId&&firebase.appId&&firebase.messagingSenderId&&row?.vapid_key);
 return Response.json({enabled,firebase:enabled?firebase:null,vapidKey:enabled?row?.vapid_key:null},{headers:{"Cache-Control":"public, max-age=300"}});
}
