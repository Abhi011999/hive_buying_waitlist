"use client";
import { useState, useTransition, useEffect } from "react";
import { recordProductActivity } from "@/lib/product-activity";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { IntentModal } from "@/components/intent-modal";
import {
  GroupDetail,
  GROUP_STATUSES,
  TIMELINES,
  countryName,
} from "@/lib/groups";
import { useUnreadMessages } from "@/hooks/use-unread-messages";
import { CalendarDays, MapPin, Users } from "lucide-react";
export function GroupPageClient({
  productId,
  productName,
  group,
  autoJoin,
  signedIn,
}: {
  productId: string;
  productName: string;
  group: GroupDetail | null;
  autoJoin: boolean;
  signedIn: boolean;
}) {
  const router = useRouter();
  const { refetch } = useUnreadMessages();
  const [showIntent, setShowIntent] = useState(autoJoin);
  const [refreshing, startTransition] = useTransition();
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (signedIn) recordProductActivity(productId, "product_view");
  }, [productId, signedIn]);
  async function leave() {
    if (!confirm("Leave this buying group?")) return;
    setLeaving(true);
    try {
      const res = await fetch("/api/groups/join", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      if (!res.ok) throw new Error();
      toast.success("You left the group");
      void refetch();
      window.dispatchEvent(new Event("hive-group-updates"));
      startTransition(() => router.refresh());
    } catch {
      toast.error("Could not leave group");
    } finally {
      setLeaving(false);
    }
  }
  return (
    <>
      <div className="mt-5 rounded-2xl border bg-card p-5 sm:p-6">
        {group ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Your buying group</h2>
              <span className="rounded-full bg-amber-400/15 px-3 py-1 text-xs font-medium text-amber-300">
                {GROUP_STATUSES[group.status]}
              </span>
            </div>
            <div className="mt-4 flex flex-wrap gap-4 text-sm text-foreground/70">
              <span className="flex items-center gap-1.5">
                <CalendarDays size={16} />
                {TIMELINES[group.buying_timeline]}
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin size={16} />
                {[
                  group.member_city,
                  group.country && countryName(group.country),
                ]
                  .filter(Boolean)
                  .join(", ") || "Any location"}
              </span>
              <span className="flex items-center gap-1.5">
                <Users size={16} />
                {group.member_count} / {group.target_size} buyers
              </span>
            </div>
            <div className="mt-4 h-2 rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-amber-400"
                style={{
                  width: `${Math.min(100, (group.member_count / group.target_size) * 100)}%`,
                }}
              />
            </div>
            {group.closes_at && (
              <p className="mt-2 text-xs text-foreground/60">
                Target date{" "}
                {new Date(group.closes_at).toLocaleDateString("en-IN")}
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={leaving || refreshing}
                onClick={() => setShowIntent(true)}>
                Edit preferences
              </Button>
              <Button
                variant="ghost"
                disabled={leaving || refreshing}
                onClick={leave}>
                {leaving || refreshing ? "Leaving…" : "Leave group"}
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p>Find buyers with similar purchase plans.</p>
            <Button
              onClick={() => setShowIntent(true)}
              className="rounded-full">
              Team up to buy
            </Button>
          </div>
        )}
      </div>
      <IntentModal
        open={showIntent}
        onOpenChange={setShowIntent}
        productId={productId}
        productName={productName}
        group={group}
      />
    </>
  );
}
