import {env} from "cloudflare:workers";
export const dynamic="force-dynamic";
export async function GET(){
 const firebase={apiKey:env.FIREBASE_API_KEY??"",authDomain:env.FIREBASE_AUTH_DOMAIN??"",projectId:env.FIREBASE_PROJECT_ID??"",storageBucket:env.FIREBASE_STORAGE_BUCKET??"",messagingSenderId:env.FIREBASE_MESSAGING_SENDER_ID??"",appId:env.FIREBASE_APP_ID??""};
 const enabled=!!(firebase.apiKey&&firebase.projectId&&firebase.appId&&firebase.messagingSenderId&&env.FIREBASE_VAPID_KEY);
 return Response.json({enabled,firebase:enabled?firebase:null,vapidKey:enabled?env.FIREBASE_VAPID_KEY:null},{headers:{"Cache-Control":"public, max-age=300"}});
}
