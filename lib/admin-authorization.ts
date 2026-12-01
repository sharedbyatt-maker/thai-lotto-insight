export type AdminEnvironment={SYNC_TOKEN?:string};
export function isAdminAuthorized(request:Request,_user:null,environment:AdminEnvironment){
  const token=request.headers.get("x-sync-token")??request.headers.get("authorization")?.replace(/^Bearer\\s+/i,"");
  return !!environment.SYNC_TOKEN&&!!token&&constantTimeEqual(token,environment.SYNC_TOKEN);
}
function constantTimeEqual(a:string,b:string){let diff=a.length^b.length;const length=Math.max(a.length,b.length);for(let i=0;i<length;i++)diff|=(a.charCodeAt(i%Math.max(1,a.length))||0)^(b.charCodeAt(i%Math.max(1,b.length))||0);return diff===0}
