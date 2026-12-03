import {env} from "cloudflare:workers";

type ServiceAccount={project_id:string;client_email:string;private_key:string;token_uri?:string};
type FcmPayload={platform:"web"|"android";token:string;title:string;body:string;link:string;imageUrl?:string|null;campaignId:string};
let pendingAccessToken: Promise<string> | undefined;
let cachedAccessToken:{value:string;expiresAt:number}|null=null;
const encoder=new TextEncoder();
function base64Url(bytes:Uint8Array){let binary="";for(const byte of bytes)binary+=String.fromCharCode(byte);return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"")}
function pemBytes(pem:string){const clean=pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"");const binary=atob(clean);return Uint8Array.from(binary,c=>c.charCodeAt(0))}
async function signedAssertion(account:ServiceAccount){
 const now=Math.floor(Date.now()/1000),header=base64Url(encoder.encode(JSON.stringify({alg:"RS256",typ:"JWT"}))),claims=base64Url(encoder.encode(JSON.stringify({iss:account.client_email,scope:"https://www.googleapis.com/auth/firebase.messaging",aud:account.token_uri||"https://oauth2.googleapis.com/token",iat:now,exp:now+3600})));
 const input=header+"."+claims,key=await crypto.subtle.importKey("pkcs8",pemBytes(account.private_key),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
 const signature=new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,encoder.encode(input)));
 return input+"."+base64Url(signature);
}
async function accessToken(account:ServiceAccount){
 if(cachedAccessToken&&cachedAccessToken.expiresAt>Date.now()+60_000)return cachedAccessToken.value;
 if(!pendingAccessToken)pendingAccessToken=(async()=>{
  const assertion=await signedAssertion(account);
  const response=await fetch(account.token_uri||"https://oauth2.googleapis.com/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion}),signal:AbortSignal.timeout(8000)});
  const data=await response.json() as {access_token?:string;expires_in?:number;error?:string};
  if(!response.ok||!data.access_token)throw new Error("Google OAuth token exchange failed");
  cachedAccessToken={value:data.access_token,expiresAt:Date.now()+(data.expires_in??3600)*1000};
  return data.access_token;
 })().finally(()=>{pendingAccessToken=undefined});
 return pendingAccessToken;
}
export async function sendFcmMessage(payload:FcmPayload){
 const raw=env.FCM_SERVICE_ACCOUNT_JSON;if(!raw)throw new Error("FCM_SERVICE_ACCOUNT_JSON secret is not configured");
 let account:ServiceAccount;try{account=JSON.parse(raw) as ServiceAccount}catch{throw new Error("FCM service account secret is not valid JSON")}
 if(!account.project_id||!account.client_email||!account.private_key)throw new Error("FCM service account is missing required fields");
 const token=await accessToken(account);
 const data={title:payload.title,body:payload.body,link:payload.link,campaignId:payload.campaignId,...(payload.imageUrl?{imageUrl:payload.imageUrl}:{})};
 const platform=payload.platform==="android" ? {
  notification:{title:payload.title,body:payload.body,...(payload.imageUrl?{image:payload.imageUrl}:{})},
  android:{priority:"HIGH",notification:{channel_id:"updates",sound:"default",tag:payload.campaignId}},
 } : {webpush:{headers:{Urgency:"high"}}};
 const message={message:{token:payload.token,data,...platform}};
 const response=await fetch("https://fcm.googleapis.com/v1/projects/"+encodeURIComponent(account.project_id)+"/messages:send",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify(message),signal:AbortSignal.timeout(8000)});
 const result=await response.json().catch(()=>({})) as {error?:{message?:string;details?:{errorCode?:string}[]}};
 if(!response.ok){const code=result.error?.details?.find(x=>x.errorCode)?.errorCode||"";return{ok:false as const,invalidToken:code==="UNREGISTERED",error:result.error?.message||"FCM request failed ("+response.status+")"}}
 return{ok:true as const};
}
