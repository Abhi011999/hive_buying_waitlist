"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Search, Users } from "lucide-react";
import { AccountAvatar } from "@/components/account-avatar";
import {
  GROUP_STATUSES,
  TIMELINES,
  countryName,
  type GroupStatus,
  type Timeline,
} from "@/lib/groups";
import { filterField, type ReportingWindow } from "./filters";
import type { Group } from "./dashboard";

type Membership = {
  id: string;
  group_id: string;
  user_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  product: string;
  category: string;
  city: string;
  country: string;
  group_status: GroupStatus;
  group_timeline: Timeline;
  buying_timeline: Timeline | null;
  joined_at: string;
  current_member: boolean;
};

const pageSize = 50;
const date = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });

export function AdminMemberships({
  groups,
  days,
  window,
  initialMode,
  initialTimeline,
  onOpen,
  refreshToken,
}: {
  groups: Group[];
  days: number;
  window?: ReportingWindow;
  initialMode: "recent" | "current";
  initialTimeline: string;
  onOpen: (group: Group) => void;
  refreshToken: unknown;
}) {
  const [mode, setMode] = useState(initialMode);
  const [timeline, setTimeline] = useState(initialTimeline);
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{
    total: number;
    memberships: Membership[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const start = window?.start;
  const end = window?.end;
  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setFailed(false);
    const timer = setTimeout(
      async () => {
        try {
          const params = new URLSearchParams({
            memberships: "1",
            mode,
            timeline,
            category,
            q: query,
            offset: String(offset),
          });
          if (mode === "recent" && start && end) {
            params.set("since", start);
            params.set("until", end);
          }
          const res = await fetch(`/api/admin?${params}`, {
            signal: abort.signal,
          });
          if (!res.ok) throw new Error();
          const data = await res.json();
          if (!abort.signal.aborted) {
            if (offset > 0 && offset >= data.total) {
              setOffset(
                Math.max(0, Math.floor((data.total - 1) / pageSize) * pageSize),
              );
            } else {
              setResult(data);
            }
          }
        } catch {
          if (!abort.signal.aborted) setFailed(true);
        } finally {
          if (!abort.signal.aborted) setLoading(false);
        }
      },
      query ? 250 : 0,
    );
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [
    mode,
    timeline,
    category,
    query,
    offset,
    retry,
    start,
    end,
    refreshToken,
  ]);

  function resetPage() {
    setOffset(0);
    setResult(null);
  }

  return (
    <section className="neo-surface overflow-hidden rounded-[1.5rem]">
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">
              {mode === "recent"
                ? "New membership events"
                : "Current group memberships"}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {mode === "recent"
                ? "Each join is listed, including buyers who later left or rejoined."
                : "Buyers currently in a group, with their selected purchase timeline."}
            </p>
          </div>
          {result && (
            <span className="rounded-full bg-secondary px-3 py-1 text-sm font-semibold tabular-nums">
              {result.total} memberships
            </span>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {(["recent", "current"] as const).map((value) => (
            <button
              key={value}
              aria-pressed={mode === value}
              onClick={() => {
                setMode(value);
                setTimeline("");
                resetPage();
              }}
              className={`min-h-10 rounded-full px-4 text-sm font-medium ${mode === value ? "neo-gold" : "neo-control"}`}>
              {value === "recent" ? `Last ${days} days` : "Current memberships"}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <label className="neo-inset flex min-w-0 flex-1 basis-full items-center gap-2 rounded-xl px-3 sm:basis-auto">
            <Search
              size={17}
              className="text-muted-foreground"
              aria-hidden="true"
            />
            <input
              aria-label="Search memberships"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                resetPage();
              }}
              placeholder="Search buyer, product or group…"
              className="min-h-11 w-full min-w-0 bg-transparent text-base outline-none sm:text-sm"
            />
          </label>
          <select
            aria-label="Filter membership category"
            className={filterField}
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              resetPage();
            }}>
            <option value="">All categories</option>
            {[...new Set(groups.map((g) => g.category).filter(Boolean))]
              .sort()
              .map((c) => (
                <option key={c}>{c}</option>
              ))}
          </select>
          {mode === "current" && (
            <select
              aria-label="Filter buyer timeline"
              className={filterField}
              value={timeline}
              onChange={(e) => {
                setTimeline(e.target.value);
                resetPage();
              }}>
              <option value="">All purchase timelines</option>
              {Object.entries(TIMELINES).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
      {loading && (
        <p role="status" className="px-5 pb-3 text-xs text-muted-foreground">
          Loading memberships…
        </p>
      )}
      {failed && (
        <button
          className="p-5 text-destructive"
          onClick={() => setRetry((n) => n + 1)}>
          Could not load memberships. Retry.
        </button>
      )}
      {!failed && result && (
        <>
          <div className="divide-y divide-border border-t border-border">
            {result.memberships.map((m) => {
              const group = groups.find((g) => g.id === m.group_id);
              return (
                <div
                  key={m.id}
                  className="grid gap-3 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-center">
                  <div className="flex min-w-0 items-center gap-3">
                    <AccountAvatar name={m.name} url={m.avatar_url} />
                    <div className="min-w-0">
                      <p className="font-semibold [overflow-wrap:anywhere]">
                        {m.name}
                      </p>
                      <p className="break-all text-xs text-muted-foreground">
                        {m.email || m.phone || "Contact unavailable"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {date(m.joined_at)}
                      </p>
                    </div>
                  </div>
                  <div className="min-w-0 text-sm">
                    <p className="font-medium">{m.product}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {TIMELINES[m.buying_timeline || m.group_timeline]} ·{" "}
                      {m.city || countryName(m.country)} ·{" "}
                      {GROUP_STATUSES[m.group_status]}
                    </p>
                    <p className="mt-1 text-xs text-honey-ink">
                      {m.current_member
                        ? "Current group member"
                        : "No longer in group"}
                    </p>
                  </div>
                  <button
                    disabled={!group}
                    onClick={() => group && onOpen(group)}
                    className="neo-control flex min-h-10 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-honey-ink disabled:opacity-50">
                    <Users size={15} /> View group <ChevronRight size={15} />
                  </button>
                </div>
              );
            })}
            {!result.memberships.length && !loading && (
              <p className="p-8 text-center text-sm text-muted-foreground">
                No matching memberships.
              </p>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-border p-4 text-xs text-muted-foreground">
            <span>
              {result.total ? offset + 1 : 0}–
              {Math.min(offset + pageSize, result.total)} of {result.total}
            </span>
            <div className="flex gap-2">
              <button
                aria-label="Previous memberships"
                disabled={loading || offset === 0}
                onClick={() => setOffset((n) => Math.max(0, n - pageSize))}
                className="neo-control rounded-lg p-2 disabled:opacity-35">
                <ChevronLeft size={16} />
              </button>
              <button
                aria-label="Next memberships"
                disabled={loading || offset + pageSize >= result.total}
                onClick={() => setOffset((n) => n + pageSize)}
                className="neo-control rounded-lg p-2 disabled:opacity-35">
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
