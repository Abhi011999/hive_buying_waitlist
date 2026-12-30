import { redirect } from "next/navigation";
import { createClient, getSessionUser } from "@/lib/supabase/server";
import Header from "@/components/header";
import { NotificationList } from "./list";
export const metadata = {title:"Notifications | HiveBuying",robots:{index:false,follow:false}};
export default async function NotificationsPage() {
  if (!(await getSessionUser())) redirect("/login?redirect=/notifications");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("hive_notifications");
  return (
    <main className="min-h-screen">
      <Header />
      <div className="hive-page-enter mx-auto max-w-3xl px-4 pb-24 pt-24 sm:px-6 sm:pt-28">
        <h1 className="text-3xl font-bold">Notifications</h1>
        <p className="mb-6 mt-2 text-muted-foreground">
          Updates from your buying groups.
        </p>
        {error ? (
          <p>Unable to load updates. Please refresh.</p>
        ) : (
          <NotificationList items={data || []} />
        )}
      </div>
    </main>
  );
}
