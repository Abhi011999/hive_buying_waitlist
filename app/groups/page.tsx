import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, getSessionUser } from "@/lib/supabase/server";
import Header from "@/components/header";
import { GroupCard } from "@/components/group-card";
import type { GroupDetail } from "@/lib/groups";
export const metadata = { title: "My buying groups | HiveBuying" };
export default async function MyGroupsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?redirect=/groups");
  const supabase = await createClient();
  const { data: memberships, error } = await supabase
    .from("group_members")
    .select(
      "id,product_id,group_id,products(id,name,brand,image_url,discount_label)",
    )
    .eq("user_id", user.id)
    .order("joined_at", { ascending: false });
  const items = await Promise.all(
    (memberships || []).map(async (membership) => {
      const [{ data: group }, { data: message }] = await Promise.all([
        supabase.rpc("hive_group_detail", { pid: membership.product_id }),
        supabase
          .from("group_messages")
          .select("content,created_at")
          .eq("group_id", membership.group_id)
          .is("removed_at", null)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      return { membership, group: group as GroupDetail | null, message };
    }),
  );
  return (
    <main className="min-h-screen pb-20">
      <Header />
      <div className="mx-auto max-w-3xl px-4 pt-28">
        <div className="mb-8 flex items-start justify-between gap-2">
          <div>
            <h1 className="text-3xl font-bold">My Groups</h1>
            <p className="mt-2 text-foreground/60">
              Manage your buying groups and follow their progress.
            </p>
          </div>
          <Link
            href="/notifications"
            className="rounded-full border px-4 py-2 text-sm">
            Updates
          </Link>
        </div>
        {error ? (
          <p>Could not load your groups. Refresh the page.</p>
        ) : !items.length ? (
          <div className="rounded-2xl border border-dashed py-16 text-center">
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
