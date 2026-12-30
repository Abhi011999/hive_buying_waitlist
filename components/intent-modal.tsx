"use client";
import { recordProductActivity } from "@/lib/product-activity";
import { useState, useEffect, useTransition } from "react";
import { useRouter, usePathname } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { TIMELINES, GroupDetail, countryName } from "@/lib/groups";
import { useUnreadMessages } from "@/hooks/use-unread-messages";
import { LOCATIONS } from "@/lib/constants";
// ISO region codes allow buyers from any country to enter their location.
const regionCodes = Array.from({ length: 26 }, (_, i) =>
  String.fromCharCode(65 + i),
)
  .flatMap((a) =>
    Array.from({ length: 26 }, (_, i) => a + String.fromCharCode(65 + i)),
  )
  .filter(
    (code) =>
      countryName(code) !== code &&
      countryName(code) !== "Unknown" &&
      !["ZZ", "EU", "UN", "QO", "XA", "XB"].includes(code),
  );
const allCountries = regionCodes.sort((a, b) =>
  countryName(a).localeCompare(countryName(b)),
);
export function IntentModal({
  open,
  onOpenChange,
  productId,
  productName,
  group,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId: string;
  productName: string;
  group?: GroupDetail | null;
}) {
  const router = useRouter();
  const [navigating, startTransition] = useTransition();
  const pathname = usePathname();
  const { refetch } = useUnreadMessages();
  const [timeline, setTimeline] = useState("");
  const [country, setCountry] = useState("IN");
  const [city, setCity] = useState("");
  const [loading, setLoading] = useState(false);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  useEffect(() => {
    if (open) {
      setTimeline(group?.buying_timeline || "");
      setCity(group?.member_city || "");
      setCountry(group?.country || "IN");
      createClient()
        .auth.getSession()
        .then(({ data }) => setAuthenticated(!!data.session));
    }
  }, [open, group]);
  useEffect(() => {
    if (open && authenticated) recordProductActivity(productId, "join_opened");
  }, [open, authenticated, productId]);
  async function submit() {
    if (!timeline) return;
    setLoading(true);
    try {
      const response = await fetch("/api/groups/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          buyingTimeline: timeline,
          country,
          city,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      toast.success(
        group ? "Buying preferences updated" : "You joined the buying group",
      );
      void refetch();
      window.dispatchEvent(new Event("hive-group-updates"));
      const path = `/groups/${productId}`;
      startTransition(() => {
        if (pathname === path && window.location.search) router.replace(path);
        else if (pathname === path) router.refresh();
        else router.push(path);
        onOpenChange(false);
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to join group",
      );
    } finally {
      setLoading(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {group ? "Edit buying preferences" : `Team up for ${productName}`}
          </DialogTitle>
          <DialogDescription>
            We&apos;ll match you with buyers planning a purchase around the same
            time and location.
          </DialogDescription>
        </DialogHeader>
        {authenticated === false ? (
          <Button
            onClick={() =>
              router.push(
                `/login?redirect=${encodeURIComponent(`/groups/${productId}?join=1`)}`,
              )
            }>
            Log in / Sign up
          </Button>
        ) : authenticated === null ? (
          <p className="py-6 text-center">Checking account…</p>
        ) : (
          <div className="space-y-5">
            <div className="space-y-2">
              <Label>When do you plan to buy?</Label>
              {Object.entries(TIMELINES)
                .filter(([key]) => key !== "legacy")
                .map(([key, label]) => (
                  <button
                    type="button"
                    key={key}
                    aria-pressed={timeline === key}
                    onClick={() => {
                      setTimeline(key);
                      recordProductActivity(
                        productId,
                        "timeline_selected",
                        key,
                      );
                    }}
                    className={`block w-full rounded-xl px-4 py-3 text-left text-sm ${timeline === key ? "neo-gold font-semibold" : "neo-control"}`}>
                    {label}
                  </button>
                ))}
            </div>
            <div className="space-y-2">
              <Label htmlFor="group-country">Country</Label>
              <select
                id="group-country"
                className="neo-inset w-full rounded-xl p-3 text-sm"
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  setCity("");
                }}>
                {allCountries.map((code) => (
                  <option value={code} key={code}>
                    {countryName(code)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="group-city">City (optional)</Label>
              <Input
                id="group-city"
                list="group-cities"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                maxLength={100}
                placeholder="Enter your city"
              />
              <datalist id="group-cities">
                {country === "IN" &&
                  LOCATIONS.filter((c) => c !== "Other City").map((c) => (
                    <option key={c} value={c} />
                  ))}
              </datalist>
            </div>
            <Button
              className="w-full rounded-full"
              disabled={loading || navigating || !timeline}
              onClick={submit}>
              {loading || navigating
                ? "Saving…"
                : group
                  ? "Save preferences"
                  : "Join group"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
