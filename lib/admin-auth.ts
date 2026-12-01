import {env} from "cloudflare:workers";
import {isAdminAuthorized} from "./admin-authorization";

export const ADMIN_SESSION_COOKIE="__Host-tl_admin_session";
export const ADMIN_SESSION_SECONDS=12*60*60;
// Cloudflare Workers WebCrypto rejects PBKDF2 iteration counts above 100,000.
// Keep this at the runtime-supported ceiling; the stored per-user value is used for verification.
const PASSWORD_ITERATIONS=100_000;
const encoder=new TextEncoder();
type AdminRow={id:string;email:string;password_hash:string;password_salt:string;password_iterations:number};
export type AdminSession={id:string;email:string;sessionId:string};

function bytesToHex(bytes:Uint8Array){return Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join("")}
function hexToBytes(value:string){return new Uint8Array(value.match(/.{1,2}/g)?.map(x=>parseInt(x,16))??[])}
function base64Url(bytes:Uint8Array){let binary="";for(const byte of bytes)binary+=String.fromCharCode(byte);return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"")}
function constantTimeEqual(a:string,b:string){let diff=a.length^b.length;const n=Math.max(a.length,b.length);for(let i=0;i<n;i++)diff|=(a.charCodeAt(i%n)||0)^(b.charCodeAt(i%n)||0);return diff===0}
async function sha256(value:string){return bytesToHex(new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(value))))}
async function derivePassword(password:string,salt:Uint8Array,iterations:number){const key=await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveBits"]);const saltBuffer=new ArrayBuffer(salt.byteLength);new Uint8Array(saltBuffer).set(salt);return bytesToHex(new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:saltBuffer,iterations},key,256)))}
export function validAdminEmail(email:string){return email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)}
export function validAdminPassword(password:string){return password.length>=12&&password.length<=128}
export async function hashAdminPassword(password:string){
  let stage="generate_salt";
  try{
    const salt=crypto.getRandomValues(new Uint8Array(16));
    stage="derive_password";
    const hash=await derivePassword(password,salt,PASSWORD_ITERATIONS);
    return{hash,salt:bytesToHex(salt),iterations:PASSWORD_ITERATIONS};
  }catch(error){
    const detail=error instanceof Error?{name:error.name,message:error.message}:{name:"UnknownError",message:String(error)};
    console.error("Admin password hash operation failed",JSON.stringify({stage,...detail}));
    throw error;
  }
}
export async function verifyAdminPassword(password:string,row:Pick<AdminRow,"password_hash"|"password_salt"|"password_iterations">|null){
  const salt=row?hexToBytes(row.password_salt):new Uint8Array(16);
  const iterations=row&&Number.isInteger(row.password_iterations)&&row.password_iterations>=100_000&&row.password_iterations<=1_000_000?row.password_iterations:PASSWORD_ITERATIONS;
  const actual=await derivePassword(password,salt,iterations);
  return !!row&&constantTimeEqual(actual,row.password_hash);
}
export async function adminExists(){const row=await env.DB.prepare("SELECT id FROM v3_admin_users WHERE id='primary' LIMIT 1").first<{id:string}>();return !!row}
export async function getAdminSession(token:string|null|undefined):Promise<AdminSession|null>{
  if(!token||token.length<32||token.length>128)return null;
  const tokenHash=await sha256(token),now=new Date().toISOString();
  return env.DB.prepare("SELECT u.id,u.email,s.id AS sessionId FROM v3_admin_sessions s JOIN v3_admin_users u ON u.id=s.admin_id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? LIMIT 1").bind(tokenHash,now).first<AdminSession>();
}
export function getSessionTokenFromCookieHeader(cookie:string|null){if(!cookie)return null;for(const item of cookie.split(";")){const [name,...rest]=item.trim().split("=");if(name===ADMIN_SESSION_COOKIE)return rest.join("=")||null}return null}
export function getSessionToken(request:Request){return getSessionTokenFromCookieHeader(request.headers.get("cookie"))}
export function sessionCookie(token:string){return `${ADMIN_SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${ADMIN_SESSION_SECONDS}`}
export function clearSessionCookie(){return `${ADMIN_SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`}
export async function createAdminSession(adminId:string){const token=base64Url(crypto.getRandomValues(new Uint8Array(32))),now=new Date(),expires=new Date(now.getTime()+ADMIN_SESSION_SECONDS*1000).toISOString();await env.DB.prepare("INSERT INTO v3_admin_sessions(id,admin_id,token_hash,expires_at,created_at,revoked_at) VALUES(?,?,?,?,?,NULL)").bind(crypto.randomUUID(),adminId,await sha256(token),expires,now.toISOString()).run();return token}
export async function revokeAdminSession(token:string|null|undefined){if(!token)return;await env.DB.prepare("UPDATE v3_admin_sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL").bind(new Date().toISOString(),await sha256(token)).run()}
export async function createInitialAdmin(email:string,password:string,bootstrapToken:string){
  let expected:string|undefined;
  try{expected=env.ADMIN_BOOTSTRAP_TOKEN}catch(error){console.error("Admin setup bootstrap secret binding could not be read",error);return{ok:false as const,reason:"setup_config_error"}}
  if(!expected||!constantTimeEqual(bootstrapToken,expected))return{ok:false as const,reason:"invalid_setup_token"};
  if(!validAdminEmail(email)||!validAdminPassword(password))return{ok:false as const,reason:"invalid_input"};
  let hashed:Awaited<ReturnType<typeof hashAdminPassword>>;
  try{hashed=await hashAdminPassword(password)}catch(error){console.error("Admin setup password hashing failed",error);return{ok:false as const,reason:"password_hash_error"}}
  const now=new Date().toISOString();
  try{const result=await env.DB.prepare("INSERT INTO v3_admin_users(id,email,password_hash,password_salt,password_iterations,created_at,updated_at) SELECT 'primary',?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM v3_admin_users WHERE id='primary')").bind(email.trim().toLowerCase(),hashed.hash,hashed.salt,hashed.iterations,now,now).run<{meta?:{changes?:number}}>();if((result.meta?.changes??0)!==1)return{ok:false as const,reason:"already_initialized"};return{ok:true as const,adminId:"primary"}}catch(error){console.error("Admin setup D1 insert failed",error);return{ok:false as const,reason:"storage_error"}}
}
export async function findAdminByEmail(email:string){return env.DB.prepare("SELECT id,email,password_hash,password_salt,password_iterations FROM v3_admin_users WHERE email=? LIMIT 1").bind(email.trim().toLowerCase()).first<AdminRow>()}
export async function recordAdminLoginFailure(rateKey:string){
  const now=new Date(),nowIso=now.toISOString(),windowStart=new Date(now.getTime()-15*60_000).toISOString(),lockedUntil=new Date(now.getTime()+15*60_000).toISOString();
  await env.DB.prepare("INSERT INTO v3_admin_login_attempts(rate_key,failures,window_started_at,locked_until) VALUES(?,1,?,NULL) ON CONFLICT(rate_key) DO UPDATE SET failures=CASE WHEN window_started_at<=? THEN 1 ELSE failures+1 END,window_started_at=CASE WHEN window_started_at<=? THEN excluded.window_started_at ELSE window_started_at END,locked_until=CASE WHEN (CASE WHEN window_started_at<=? THEN 1 ELSE failures+1 END)>=5 THEN ? ELSE NULL END").bind(rateKey,nowIso,windowStart,windowStart,windowStart,lockedUntil).run();
}
export async function clearAdminLoginFailures(rateKey:string){await env.DB.prepare("DELETE FROM v3_admin_login_attempts WHERE rate_key=?").bind(rateKey).run()}
export async function hashAdminRateKey(value:string){return sha256(value)}
export async function adminLoginLocked(rateKey:string){const row=await env.DB.prepare("SELECT locked_until FROM v3_admin_login_attempts WHERE rate_key=?").bind(rateKey).first<{locked_until:string|null}>();return !!row?.locked_until&&row.locked_until>new Date().toISOString()}
export async function auditAdminEvent(adminId:string|null,eventType:string,details:Record<string,unknown>={}){await env.DB.prepare("INSERT INTO v3_admin_audit_events(admin_id,event_type,details,created_at) VALUES(?,?,?,?)").bind(adminId,eventType,JSON.stringify(details),new Date().toISOString()).run()}
function sameOriginAdminRequest(request:Request){const origin=request.headers.get("origin");if(origin){try{return new URL(origin).origin===new URL(request.url).origin}catch{return false}}if(request.headers.get("sec-fetch-site")==="same-origin")return true;const referer=request.headers.get("referer");if(referer){try{return new URL(referer).origin===new URL(request.url).origin}catch{return false}}return false}
export async function requireAdminApi(request:Request,options:{allowSyncToken?:boolean}={}){
  const environment={SYNC_TOKEN:env.SYNC_TOKEN??process.env.SYNC_TOKEN};
  if(options.allowSyncToken&&isAdminAuthorized(request,null,environment))return true;
  if(!sameOriginAdminRequest(request))return false;
  return !!await getAdminSession(getSessionToken(request));
}
export const unauthorized=()=>Response.json({error:"Unauthorized"},{status:401});
