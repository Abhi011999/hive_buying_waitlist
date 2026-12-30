import { countryName, GROUP_STATUSES, TIMELINES } from "@/lib/groups";
import type { Group } from "./dashboard";

export type ReportingWindow = { start: string; end: string };

export function isActiveGroup(group: Group) {
  return (
    group.member_count > 0 &&
    ["open", "target_reached", "coordinating"].includes(group.status)
  );
}

export function groupMatches(group: Group, query: string) {
  return [
    group.product,
    group.category,
    group.city,
    group.country,
    countryName(group.country),
    group.id,
    GROUP_STATUSES[group.status],
    TIMELINES[group.timeline],
  ]
    .join(" ")
    .toLowerCase()
    .includes(query.trim().toLowerCase());
}

export const filterField =
  "neo-control min-h-11 min-w-0 max-w-full rounded-xl px-3 py-2 text-sm text-foreground";
