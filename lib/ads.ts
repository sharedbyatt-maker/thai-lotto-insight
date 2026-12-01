export const AD_PLACEMENTS=["site_top","home_inline","results_inline","site_footer"] as const;
export type AdPlacement=typeof AD_PLACEMENTS[number];
export type AdProvider="banner"|"adsense";
export type AdInput={title:string;provider:AdProvider;placement:AdPlacement;status:"draft"|"active"|"paused"|"archived";imageUrl:string|null;targetUrl:string|null;altText:string|null;adsenseSlot:string|null;deviceTarget:"all"|"mobile"|"desktop";startsAt:string|null;endsAt:string|null;priority:number};
const allowedStatuses=["draft","active","paused","archived"];
function optionalHttpsUrl(value:unknown){if(value===null||value==="")return null;if(typeof value!=="string"||value.length>2048)return undefined;try{const url=new URL(value);return url.protocol==="https:"?url.toString():undefined}catch{return undefined}}
function optionalDate(value:unknown){if(value===null||value==="")return null;if(typeof value!=="string"||value.length>40)return undefined;const date=new Date(value);return Number.isFinite(date.getTime())?date.toISOString():undefined}
export function validateAdInput(value:unknown):AdInput|null{
 if(!value||typeof value!=="object")return null;const x=value as Record<string,unknown>;
 if(typeof x.title!=="string"||!x.title.trim()||x.title.trim().length>100)return null;
 if(x.provider!=="banner"&&x.provider!=="adsense")return null;
 if(!AD_PLACEMENTS.includes(x.placement as AdPlacement))return null;
 if(!allowedStatuses.includes(String(x.status)))return null;
 if(x.deviceTarget!=="all"&&x.deviceTarget!=="mobile"&&x.deviceTarget!=="desktop")return null;
 const imageUrl=optionalHttpsUrl(x.imageUrl),targetUrl=optionalHttpsUrl(x.targetUrl);
 const startsAt=optionalDate(x.startsAt),endsAt=optionalDate(x.endsAt);
 if(imageUrl===undefined||targetUrl===undefined||startsAt===undefined||endsAt===undefined)return null;
 if(startsAt&&endsAt&&endsAt<=startsAt)return null;
 const altText=typeof x.altText==="string"?x.altText.trim().slice(0,180):"";
 const slot=typeof x.adsenseSlot==="string"?x.adsenseSlot.trim():"";
 if(x.provider==="banner"&&(!imageUrl||!targetUrl||!altText))return null;
 if(x.provider==="adsense"&&!/^\d{8,24}$/.test(slot))return null;
 const priority=Number(x.priority??0);if(!Number.isInteger(priority)||priority< -100||priority>1000)return null;
 return{title:x.title.trim(),provider:x.provider,placement:x.placement as AdPlacement,status:x.status as AdInput["status"],imageUrl,targetUrl,altText:altText||null,adsenseSlot:slot||null,deviceTarget:x.deviceTarget,startsAt,endsAt,priority};
}
export function validateAdsSettings(value:unknown){
 if(!value||typeof value!=="object")return null;const x=value as Record<string,unknown>;
 if(typeof x.adsEnabled!=="boolean"||typeof x.directAdsEnabled!=="boolean"||typeof x.adsenseEnabled!=="boolean")return null;
 const publisher=typeof x.adsensePublisherId==="string"?x.adsensePublisherId.trim():"";
 if(publisher&&!/^ca-pub-\d{16}$/.test(publisher))return null;
 if(x.adsenseEnabled&&!publisher)return null;
 return{adsEnabled:x.adsEnabled,directAdsEnabled:x.directAdsEnabled,adsenseEnabled:x.adsenseEnabled,adsensePublisherId:publisher||null};
}
