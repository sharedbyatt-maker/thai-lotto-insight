import {requireAdminPage} from "../../../lib/admin-page-auth";
import {AdminNotifications} from "../../../components/admin-notifications";
import {AdminPageShell} from "../../../components/admin-page-shell";
export const dynamic="force-dynamic";
export default async function AdminNotificationsPage(){const user=await requireAdminPage();return <AdminPageShell userEmail={user.email} active="notifications" title="Push notifications" description="Reach opted-in website and Android users with timely updates."><AdminNotifications/></AdminPageShell>}
