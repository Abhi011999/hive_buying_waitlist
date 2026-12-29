import { redirect, notFound } from "next/navigation";
import { createClient, getSessionUser } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/admin";
import AdminDashboard from "./dashboard";
export const metadata = {
  title: "HiveBuying | Admin dashboard",
  robots: { index: false, follow: false },
};
export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?redirect=/admin");
  if (!user.email_confirmed_at || !isAdminEmail(user.email)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("hive_admin_snapshot", {
    days: 30,
  });
  return (
    <AdminDashboard
      initial={data}
      initialError={
        error
          ? "Could not load dashboard metrics. Check the database migration."
          : null
      }
      email={user.email!}
    />
  );
}
