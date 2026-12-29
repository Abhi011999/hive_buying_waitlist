export const TIMELINES = {
  immediately: "1–3 days",
  "1_2_weeks": "1–2 weeks",
  after_month: "After one month",
  legacy: "Existing group",
} as const;
export const GROUP_STATUSES = {
  open: "Gathering buyers",
  target_reached: "Target reached",
  coordinating: "Coordinating",
  completed: "Completed",
  cancelled: "Cancelled",
  expired: "Expired",
} as const;
export type GroupStatus = keyof typeof GROUP_STATUSES;
export type Timeline = keyof typeof TIMELINES;
export type GroupDetail = {
  id: string;
  timeline: Timeline;
  buying_timeline: Timeline;
  city: string;
  country: string;
  member_city: string | null;
  target_size: number;
  member_count: number;
  status: GroupStatus;
  closes_at: string | null;
};
const regions = new Intl.DisplayNames(["en"], { type: "region" });
export function countryName(code?: string | null) {
  if (!code || !/^[A-Z]{2}$/.test(code)) return "Unknown";
  return regions.of(code) || code;
}
export function safeRedirect(value?: string | null) {
  return value &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\")
    ? value
    : "/";
}
