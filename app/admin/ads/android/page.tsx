import {requireAdminPage} from "../../../../lib/admin-page-auth";
import {AndroidAdMobManager} from "../../../../components/android-admob-manager";
import {AdminPageShell} from "../../../../components/admin-page-shell";
export const dynamic="force-dynamic";
export default async function AndroidAdsPage(){const user=await requireAdminPage();return <AdminPageShell userEmail={user.email} active="ads" title="Android · AdMob" description="Manage your Android app monetization and ad placements."><AndroidAdMobManager/></AdminPageShell>}
