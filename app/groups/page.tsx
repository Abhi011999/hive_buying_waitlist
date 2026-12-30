import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, getBuyerId } from "@/lib/supabase/server";
import Header from "@/components/header";
import { GroupCard } from "@/components/group-card";
import type { GroupDetail } from "@/lib/groups";
export const metadata = {
  robots: { index: false, follow: false },
  title: "My buying groups | HiveBuying",
};
export default async function MyGroupsPage() {
  const user = await getBuyerId();
  if (!user) redirect("/login?redirect=/groups");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("hive_my_groups");
  const items: {
    membership: React.ComponentProps<typeof GroupCard>["membership"];
    group: GroupDetail;
    message: { content: string; created_at: string } | null;
  }[] = data || [];
  return (
    <main className="min-h-screen pb-20">
      <Header />
      <div className="hive-page-enter mx-auto max-w-3xl px-4 pb-8 pt-24 sm:px-6 sm:pt-28">
        <div className="mb-8 flex items-start justify-between gap-2">
          <div>
            <h1 className="text-3xl font-bold">My Groups</h1>
            <p className="mt-2 text-muted-foreground">
              Manage your buying groups and follow their progress.
            </p>
          </div>
          <Link
            href="/notifications"
            className="neo-control rounded-full px-4 py-2 text-sm font-semibold">
            Updates
          </Link>
        </div>
        {error ? (
          <p>Could not load your groups. Refresh the page.</p>
        ) : !items.length ? (
          <div className="neo-inset rounded-2xl py-16 text-center">
            <p>You have not joined a group yet.</p>
            <Link href="/explore" className="mt-4 inline-block underline">
              Explore products
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map(({ membership, group, message }) => {
              const product = Array.isArray(membership.products)
                ? membership.products[0]
                : membership.products;
              if (!product || !group) return null;
              return (
                <GroupCard
                  key={membership.id}
                  membership={{ ...membership, products: product }}
                  group={group}
                  memberCount={group.member_count}
                  lastMessage={message || undefined}
                />
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
