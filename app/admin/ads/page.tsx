import {requireAdminPage} from "../../../lib/admin-page-auth";
import {AdminAdsManager} from "../../../components/admin-ads-manager";
import {AdminPageShell} from "../../../components/admin-page-shell";
export const dynamic="force-dynamic";
export default async function AdminAdsPage(){const user=await requireAdminPage();return <AdminPageShell userEmail={user.email} active="website-ads" title="Website ads" description="Manage direct banner campaigns and Google AdSense placements."><AdminAdsManager/></AdminPageShell>}
