"use client";

import { ChevronRight, MessageSquare, Users } from "lucide-react";
import { GROUP_STATUSES, TIMELINES, countryName } from "@/lib/groups";
import type { Group } from "./dashboard";

export function CompactGroupList({
  groups,
  onOpen,
  empty = "No groups yet.",
}: {
  groups: Group[];
  onOpen: (group: Group) => void;
  empty?: string;
}) {
  if (!groups.length)
    return (
      <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-white/55">
        {empty}
      </p>
    );
  return (
    <div className="divide-y divide-white/10 rounded-xl border border-white/10">
      {groups.map((group) => (
        <button
          key={group.id}
          onClick={() => onOpen(group)}
          className="flex w-full items-center gap-3 p-4 text-left transition hover:bg-white/5">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{group.product}</p>
            <p className="mt-1 text-xs text-white/55">
              {TIMELINES[group.timeline]} ·{" "}
              {group.city || countryName(group.country)} ·{" "}
              {group.id.slice(0, 8)}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/70">
              <span className="flex items-center gap-1">
                <Users size={14} /> {group.member_count} / {group.target_size}{" "}
                buyers
              </span>
              <span className="flex items-center gap-1">
                <MessageSquare size={14} /> {group.messages} messages
              </span>
              <span className="text-amber-200">
                {GROUP_STATUSES[group.status]}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-white/50">
              Created{" "}
              {group.created_at
                ? new Date(group.created_at).toLocaleDateString("en-IN", {
                    timeZone: "Asia/Kolkata",
                  })
                : "—"}
            </p>
          </div>
          <ChevronRight size={18} className="shrink-0 text-amber-300" />
        </button>
      ))}
    </div>
  );
}
