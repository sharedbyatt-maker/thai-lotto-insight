declare type Fetcher={fetch(request:Request):Promise<Response>};
declare interface D1PreparedStatement{bind(...values:unknown[]):D1PreparedStatement;first<T=unknown>(column?:string):Promise<T|null>;run<T=unknown>():Promise<T>;all<T=unknown>():Promise<T>;raw<T=unknown>():Promise<T[]>;}
declare interface D1Database{prepare(query:string):D1PreparedStatement;batch<T=unknown>(statements:D1PreparedStatement[]):Promise<T[]>;exec(query:string):Promise<unknown>;dump():Promise<ArrayBuffer>;}
declare module "cloudflare:workers"{export const env:{DB:D1Database;ASSETS?:Fetcher;ADMIN_EMAIL?:string;ADMIN_BOOTSTRAP_TOKEN?:string;SYNC_TOKEN?:string;ANALYSIS_TOKEN?:string;THAI_LOTTO_DIRECT_CLOUDFLARE?:string;APP_BUILD_SHA?:string;APP_DEPLOYMENT_VERSION?:string;FCM_SERVICE_ACCOUNT_JSON?:string};}
