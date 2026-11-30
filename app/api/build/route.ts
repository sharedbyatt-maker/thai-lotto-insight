import{env}from"cloudflare:workers";import{publicBuildInfo}from"../../../lib/build-info";
export const dynamic="force-dynamic";
export async function GET(){return Response.json(publicBuildInfo({APP_BUILD_SHA:env.APP_BUILD_SHA??process.env.APP_BUILD_SHA,APP_DEPLOYMENT_VERSION:env.APP_DEPLOYMENT_VERSION??process.env.APP_DEPLOYMENT_VERSION}),{headers:{"Cache-Control":"no-store, no-cache, must-revalidate, max-age=0",Pragma:"no-cache",Expires:"0"}})}
