"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BadgeCheck,
  MessageSquare,
  Search,
  Users,
} from "lucide-react";
import { GROUP_STATUSES, TIMELINES, countryName } from "@/lib/groups";
import type { Group } from "./dashboard";
import { filterField, groupMatches, isActiveGroup } from "./filters";

export type ChatScope = "recent" | "active" | "all";

export function recentChats(groups: Group[]) {
  return [...groups].sort(
    (a, b) =>
      (Date.parse(b.last_message_at || "") || 0) -
        (Date.parse(a.last_message_at || "") || 0) || b.messages - a.messages,
  );
}

const date = (value?: string | null) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      })
    : "No messages yet";

function Conversation({
  group,
  onOpen,
  showPeriod,
}: {
  group: Group;
  onOpen: (group: Group) => void;
  showPeriod: boolean;
}) {
  return (
    <button
      onClick={() => onOpen(group)}
      className="flex w-full min-w-0 items-start gap-3 border-b border-border p-4 text-left last:border-b-0 hover:bg-secondary/60 sm:items-center sm:px-5">
      <span className="neo-control relative grid h-11 w-11 shrink-0 place-items-center rounded-xl text-honey-ink">
        <MessageSquare size={20} aria-hidden="true" />
        {isActiveGroup(group) && (
          <span className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full border-2 border-card bg-emerald-500" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold [overflow-wrap:anywhere]">
            {group.product}
          </span>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground">
            {GROUP_STATUSES[group.status]}
          </span>
        </span>
        <span className="mt-1 block text-xs text-muted-foreground">
          {TIMELINES[group.timeline]} ·{" "}
          {group.city || countryName(group.country)} · {group.id.slice(0, 8)}
        </span>
        <span className="mt-1.5 flex min-w-0 items-center gap-1 text-sm text-foreground/85">
          {group.last_message_leader && (
            <BadgeCheck
              size={14}
              className="shrink-0 text-honey-ink"
              aria-label="Group leader"
            />
          )}
          <span className="truncate">
            {group.last_message || "No messages yet"}
          </span>
        </span>
        {group.last_message_at && (
          <span className="mt-1 block text-[11px] text-muted-foreground">
            {date(group.last_message_at)}
          </span>
        )}
      </span>
      <span className="flex min-w-0 shrink-0 flex-col items-end gap-2 text-xs">
        <span className="flex items-center gap-1 rounded-full bg-accent/60 px-2.5 py-1 font-semibold text-honey-ink">
          <MessageSquare size={13} aria-hidden="true" />{" "}
          {showPeriod ? (group.messages_in_period ?? 0) : group.messages}
        </span>
        <span className="hidden items-center gap-1 text-muted-foreground sm:flex">
          <Users size={13} aria-hidden="true" /> {group.member_count}
        </span>
        <ArrowUpRight size={16} className="text-honey-ink" aria-hidden="true" />
      </span>
    </button>
  );
}

export function ChatInbox({
  groups,
  days,
  initialScope,
  onOpen,
}: {
  groups: Group[];
  days: number;
  initialScope: ChatScope;
  onOpen: (group: Group) => void;
}) {
  const [scope, setScope] = useState(initialScope);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const sorted = useMemo(() => recentChats(groups), [groups]);
  const visible = sorted.filter(
    (group) =>
      (scope === "all" ||
        (scope === "recent"
          ? (group.messages_in_period ?? 0) > 0
          : isActiveGroup(group))) &&
      (!category || group.category === category) &&
      groupMatches(group, query),
  );
  return (
    <section className="neo-surface overflow-hidden rounded-[1.5rem]">
      <div className="border-b border-border p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-semibold">Group conversations</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Most recent message first. Open a conversation to reply or
              moderate.
            </p>
          </div>
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold tabular-nums">
            {visible.length} groups
          </span>
        </div>
        <div
          className="mt-4 flex flex-wrap gap-2"
          aria-label="Conversation filters">
          {(
            [
              ["recent", `Last ${days} days`],
              ["active", "Active chats"],
              ["all", "All chats"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              aria-pressed={scope === key}
              onClick={() => setScope(key)}
              className={`min-h-10 rounded-full px-4 text-sm font-medium ${scope === key ? "neo-gold" : "neo-control"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <label className="neo-inset flex min-w-0 items-center gap-2 rounded-xl px-3">
            <Search
              size={17}
              className="text-muted-foreground"
              aria-hidden="true"
            />
            <input
              aria-label="Search conversations"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search product, group or location…"
              className="min-h-11 w-full min-w-0 bg-transparent text-base outline-none sm:text-sm"
            />
          </label>
          <select
            aria-label="Filter chat category"
            className={filterField}
            value={category}
            onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {[...new Set(groups.map((g) => g.category).filter(Boolean))]
              .sort()
              .map((c) => (
                <option key={c}>{c}</option>
              ))}
          </select>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {scope === "recent"
            ? `${visible.reduce((n, g) => n + (g.messages_in_period ?? 0), 0)} messages in this period`
            : scope === "active"
              ? "Open, target-reached and coordinating groups with current buyers."
              : "All buying groups, including closed discussions."}
        </p>
      </div>
      {visible.map((group) => (
        <Conversation
          key={group.id}
          group={group}
          onOpen={onOpen}
          showPeriod={scope === "recent"}
        />
      ))}
      {!visible.length && (
        <p className="p-8 text-center text-sm text-muted-foreground">
          No matching conversations. Try another filter.
        </p>
      )}
    </section>
  );
}

export function QuickChats({
  groups,
  onOpen,
  onViewAll,
}: {
  groups: Group[];
  onOpen: (group: Group) => void;
  onViewAll: () => void;
}) {
  const [query, setQuery] = useState("");
  const sorted = useMemo(() => recentChats(groups), [groups]);
  const visible = sorted
    .filter((group) =>
      query.trim() ? groupMatches(group, query) : group.messages > 0,
    )
    .slice(0, 4);
  return (
    <section className="neo-surface overflow-hidden rounded-[1.5rem]">
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-semibold">
              <MessageSquare
                size={18}
                className="text-honey-ink"
                aria-hidden="true"
              />{" "}
              Recent conversations
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Find and open any group chat.
            </p>
          </div>
          <button
            onClick={onViewAll}
            className="flex items-center gap-1 rounded-lg px-2 py-2 text-sm font-semibold text-honey-ink">
            All chats <ArrowUpRight size={15} />
          </button>
        </div>
        <label className="neo-inset mt-3 flex min-w-0 items-center gap-2 rounded-xl px-3">
          <Search
            size={16}
            className="text-muted-foreground"
            aria-hidden="true"
          />
          <input
            aria-label="Quick chat search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a conversation…"
            className="min-h-11 w-full min-w-0 bg-transparent text-base outline-none sm:text-sm"
          />
        </label>
      </div>
      <div className="border-t border-border">
        {visible.map((group) => (
          <Conversation
            key={group.id}
            group={group}
            onOpen={onOpen}
            showPeriod={false}
          />
        ))}
        {!visible.length && (
          <p className="p-5 text-center text-sm text-muted-foreground">
            {query ? "No matching group." : "No group messages yet."}
          </p>
        )}
      </div>
    </section>
  );
}
