import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {ADMIN_SESSION_COOKIE,adminExists,getAdminSession} from "./admin-auth";
export async function requireAdminPage(){const store=await cookies(),session=await getAdminSession(store.get(ADMIN_SESSION_COOKIE)?.value);if(session)return session;redirect(await adminExists()?"/admin/login":"/admin/setup")}
