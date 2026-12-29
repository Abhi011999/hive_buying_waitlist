"use client";
import Link from "next/link";
import { Bell, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { GROUP_STATUSES, GroupStatus } from "@/lib/groups";
type Item = {
  product_id: string;
  product: string;
  group_id: string;
  status: GroupStatus;
  unread: boolean;
  closes_at: string | null;
};
export function NotificationList({ items }: { items: Item[] }) {
  const [list, setList] = useState(items);
  async function mark(item: Item) {
    const res = await fetch(`/api/groups/${item.product_id}/read?status=true`, {
      method: "POST",
    });
    if (res.ok) {
      window.dispatchEvent(new Event("hive-group-updates"));
      setList((prev) =>
        prev.map((x) =>
          x.group_id === item.group_id ? { ...x, unread: false } : x,
        ),
      );
    }
  }
  return (
    <div className="space-y-3">
      {!list.length && (
        <p className="rounded-2xl border border-dashed p-10 text-center">
          No group updates yet.
        </p>
      )}
      {list.map((item) => (
        <div
          key={item.group_id}
          className="flex items-center gap-4 rounded-xl border bg-card p-4">
          <div className="rounded-xl bg-amber-300/10 p-3 text-amber-300">
            <Bell size={20} />
          </div>
          <Link
            href={`/groups/${item.product_id}`}
            className="flex-1"
            onClick={() => void mark(item)}>
            <p className="font-semibold">{item.product}</p>
            <p className="text-sm text-foreground/70">
              {GROUP_STATUSES[item.status]}
            </p>
          </Link>
          {item.unread && (
            <button
              title="Mark as read"
              onClick={() => void mark(item)}
              className="flex items-center gap-1 rounded-lg border px-3 py-2 text-xs">
              <CheckCircle2 size={14} />
              Mark read
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
