import {requireAdminPage} from "../../../../lib/admin-page-auth";
import {AndroidAdMobManager} from "../../../../components/android-admob-manager";
export const dynamic="force-dynamic";
export default async function AndroidAdsPage(){const user=await requireAdminPage();return <main className="min-h-screen bg-[#0d1420] px-4 py-8 text-slate-100"><div className="mx-auto max-w-5xl"><header className="mb-7"><a href="/admin" className="text-sm text-violet-300">← Admin dashboard</a><h1 className="mt-2 text-3xl font-black">Android · AdMob</h1><p className="mt-1 text-sm text-slate-400">Configure Android ad placements. Signed in as {user.email}</p></header><AndroidAdMobManager/></div></main>}
