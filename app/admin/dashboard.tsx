"use client";
import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  Package,
  Globe2,
  LayoutDashboard,
  MessageSquare,
  Users,
  Layers3,
  RefreshCw,
  Inbox,
  ChevronRight,
} from "lucide-react";
import {
  GROUP_STATUSES,
  TIMELINES,
  countryName,
  GroupStatus,
  Timeline,
} from "@/lib/groups";
import { AdminUsers } from "./users-panel";
import { GroupPanel } from "./group-panel";
import { AdminCatalogue } from "./catalogue";
export type Group = {
  id: string;
  product: string;
  product_id: string;
  created_at: string;
  category: string;
  timeline: Timeline;
  city: string;
  country: string;
  target_size: number;
  member_count: number;
  status: GroupStatus;
  last_join: string | null;
  closes_at: string | null;
  messages: number;
  timelines: Record<string, number>;
};
type Snapshot = {
  total_users: number;
  new_users: number;
  recent_joins: number;
  active_groups: number;
  messages: number;
  countries: { country: string; count: number }[];
  intent: { timeline: Timeline; count: number }[];
  daily: { day: string; users: number; joins: number }[];
  groups: Group[];
  tickets: {
    id: string;
    name: string;
    phone: string;
    email: string | null;
    message: string;
    created_at: string;
  }[];
};
const number = (v: number | undefined) =>
  v == null ? "—" : new Intl.NumberFormat("en-IN").format(v);
const date = (v: string | null) =>
  v
    ? new Date(v).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      })
    : "—";
const field =
  "neo-control rounded-xl min-h-10 px-3 py-2 text-sm font-medium text-foreground focus:border-honey";
const panel = "neo-surface rounded-[1.5rem]";
export default function AdminDashboard({
  initial,
  initialError,
  email,
}: {
  initial: Snapshot | null;
  initialError: string | null;
  email: string;
}) {
  const [data, setData] = useState(initial);
  const [error, setError] = useState(initialError);
  const [point, setPoint] = useState("");
  const [days, setDays] = useState(30);
  const [tab, setTab] = useState("Overview");
  const [query, setQuery] = useState("");
  const [timeline, setTimeline] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Group | null>(null);
  const [groupTab, setGroupTab] = useState<"Chat" | "Members" | "Settings">(
    "Members",
  );
  const loadedDays = useRef(initial ? 30 : null);
  const generation = useRef(0);
  const load = useCallback(async () => {
    const version = ++generation.current;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin?days=${days}`);
      if (!res.ok) throw new Error();
      const result = await res.json();
      if (version !== generation.current) return;
      loadedDays.current = days;
      setData(result);
      setError(null);
    } catch {
      if (version === generation.current)
        setError("Dashboard data could not be loaded.");
    } finally {
      if (version === generation.current) setLoading(false);
    }
  }, [days]);
  useEffect(() => {
    if (loadedDays.current !== days) void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 60000);
    return () => clearInterval(timer);
  }, [load, days]);
  const groups = useMemo(
    () =>
      (data?.groups || []).filter(
        (g) =>
          (!query ||
            `${g.product} ${g.category} ${g.city} ${countryName(g.country)}`
              .toLowerCase()
              .includes(query.toLowerCase())) &&
          (!timeline || g.timeline === timeline) &&
          (!status || g.status === status) &&
          (!category || g.category === category),
      ),
    [data, query, timeline, status, category],
  );
  const activeGroup = selected
    ? data?.groups.find((g) => g.id === selected.id) || selected
    : null;
  function openGroup(
    group: Group,
    initialTab: "Chat" | "Members" | "Settings" = "Members",
  ) {
    setGroupTab(initialTab);
    setSelected(group);
  }
  const navigation = [
    ["Overview", LayoutDashboard],
    ["Buying groups", Layers3],
    ["Catalogue", Package],
    ["Users", Users],
    ["Support", Inbox],
  ] as const;
  const metrics = [
    ["Total accounts", data?.total_users, Users],
    ["New accounts", data?.new_users, Activity],
    ["Active groups", data?.active_groups, Layers3],
    ["New memberships", data?.recent_joins, ArrowUpRight],
    ["Chat messages", data?.messages, MessageSquare],
  ] as const;
  const series = useMemo(() => {
    const daily = data?.daily || [];
    const size = Math.max(1, Math.ceil(daily.length / 32));
    return Array.from({ length: Math.ceil(daily.length / size) }, (_, i) => {
      const interval = daily.slice(i * size, (i + 1) * size);
      return {
        day:
          interval.length === 1
            ? interval[0].day
            : `${interval[0].day} – ${interval.at(-1)?.day}`,
        users: interval.reduce((n, d) => n + d.users, 0),
        joins: interval.reduce((n, d) => n + d.joins, 0),
      };
    });
  }, [data]);
  const max = Math.max(1, ...series.flatMap((d) => [d.users, d.joins]));
  return (
    <div className="min-h-screen bg-background text-foreground lg:flex">
      <aside className="neo-surface relative z-10 rounded-b-[1.5rem] p-4 sm:p-5 lg:sticky lg:top-4 lg:m-4 lg:h-[calc(100dvh-2rem)] lg:w-[15rem] lg:shrink-0 lg:rounded-[1.5rem]">
        <Link href="/" className="flex items-center gap-2 pb-5">
          <img
            src="/hive-buying-black-logo.svg"
            alt="HiveBuying"
            className="h-8 w-auto max-w-[135px]"
          />
          <span className="rounded border border-honey/50 px-1.5 py-0.5 text-[10px] text-honey-ink">
            ADMIN
          </span>
        </Link>
        <nav className="grid grid-cols-3 gap-2 sm:flex sm:overflow-auto sm:pb-2 lg:flex-col lg:overflow-visible">
          {navigation.map(([name, Icon]) => (
            <button
              key={name}
              aria-pressed={tab === name}
              onClick={() => setTab(name)}
              className={`relative isolate flex min-w-0 shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2.5 text-center text-xs sm:flex-row sm:justify-start sm:gap-3 sm:px-3 sm:py-3 sm:text-left sm:text-sm ${tab === name ? "font-semibold text-primary-foreground" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"}`}>
              {tab === name && (
                <motion.span
                  layoutId="admin-navigation"
                  className="neo-gold absolute inset-0 -z-10 rounded-xl"
                  transition={{ type: "spring", stiffness: 450, damping: 38 }}
                />
              )}
              <Icon size={18} aria-hidden="true" />
              {name}
            </button>
          ))}
          <a
            href="https://vercel.com/abhis-projects-c3b78491/hive-buying-waitlist/analytics"
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-w-0 shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2.5 text-center text-xs text-muted-foreground hover:bg-secondary/60 hover:text-foreground sm:flex-row sm:justify-start sm:gap-3 sm:px-3 sm:py-3 sm:text-left sm:text-sm">
            <ArrowUpRight size={18} />
            <span className="sm:hidden">Analytics</span>
            <span className="hidden sm:inline">Vercel Analytics</span>
          </a>
        </nav>
        <div className="hidden text-xs text-muted-foreground lg:absolute lg:bottom-5 lg:block">
          <p className="max-w-48 truncate">{email}</p>
          <Link className="mt-3 inline-block text-honey-ink" href="/profile">
            Back to site ↗
          </Link>
        </div>
      </aside>
      <main className="mx-auto min-w-0 max-w-[1520px] flex-1 px-4 pb-16 pt-7 sm:px-7 lg:px-8 lg:pt-9">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-honey-ink">
              HiveBuying / Admin
            </p>
            <h1 className="mt-1 text-4xl font-semibold tracking-[-0.04em]">
              {tab}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {
                {
                  Overview: "Signups, group activity and purchase plans",
                  "Buying groups":
                    "Select a group to read chat, view members or manage its status.",
                  Users:
                    "Account details, membership history and product interactions",
                  Support: "Recent requests from buyers",
                  Catalogue:
                    "Recent groups, product activity and catalogue management",
                }[tab]
              }
            </p>
          </div>
          <div className="flex gap-2">
            {tab === "Overview" && (
              <select
                aria-label="Reporting window"
                value={days}
                onChange={(e) => {
                  loadedDays.current = null;
                  setPoint("");
                  setDays(Number(e.target.value));
                }}
                className={field}>
                <option value={7}>Last 7 days</option>
                <option value={30}>Last 30 days</option>
                <option value={90}>Last 90 days</option>
                <option value={365}>Last year</option>
              </select>
            )}
            <button onClick={load} aria-label="Refresh data" className={field}>
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </header>
        {error && (
          <div className="mb-5 rounded-xl border border-red-400/30 bg-red-50 p-4 text-sm text-red-800">
            {error}
          </div>
        )}
        {tab === "Overview" && (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
              {metrics.map(([label, value, Icon]) => (
                <div
                  key={label}
                  className={`${panel} p-4 first:col-span-2 first:border-honey/30 first:bg-gradient-to-br first:from-[#fff6d7] first:to-[#f6e5b6] sm:p-5 lg:first:col-span-1`}>
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
                    {label}
                    <span className="neo-control grid h-9 w-9 shrink-0 place-items-center rounded-xl text-honey-ink">
                      <Icon size={17} aria-hidden="true" />
                    </span>
                  </div>
                  <p className="mt-4 text-4xl font-semibold tabular-nums tracking-tight">
                    {number(value)}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-5 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
              <section className={`${panel} p-5`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold">Signups & group joins</h2>
                  <div className="flex gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <i className="h-2 w-2 rounded bg-primary" />
                      Signups
                    </span>
                    <span className="flex items-center gap-1">
                      <i className="h-2 w-2 rounded bg-teal-700/65" />
                      Joins
                    </span>
                  </div>
                </div>
                <div className="relative mt-5 flex h-44 items-end gap-[min(0.3vw,3px)] border-b border-border bg-[repeating-linear-gradient(to_top,transparent_0,transparent_43px,rgba(102,81,48,0.10)_43px,rgba(102,81,48,0.10)_44px)]">
                  {series.map((d) => (
                    <button
                      key={d.day}
                      aria-label={`${d.day} · ${d.users} signups · ${d.joins} joins`}
                      onFocus={() => setPoint(d.day)}
                      onClick={() => setPoint(d.day)}
                      onMouseEnter={() => setPoint(d.day)}
                      className="flex h-full min-w-0 flex-1 items-end gap-px hover:bg-secondary focus:bg-secondary">
                      <div
                        className="flex-1 rounded-t bg-primary"
                        style={{ height: `${(d.users / max) * 100}%` }}
                      />
                      <div
                        className="flex-1 rounded-t bg-teal-700/65"
                        style={{ height: `${(d.joins / max) * 100}%` }}
                      />
                    </button>
                  ))}
                </div>
                {series
                  .filter((d) => d.day === point)
                  .map((d) => (
                    <p
                      key={d.day}
                      className="mt-2 text-center text-xs text-foreground/90">
                      {d.day} · {d.users} signups · {d.joins} joins
                    </p>
                  ))}
                <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                  <span>{data?.daily[0]?.day}</span>
                  <span>{data?.daily.at(-1)?.day}</span>
                </div>
              </section>
              <section className={`${panel} p-5`}>
                <h2 className="flex items-center gap-2 font-semibold">
                  <Globe2 size={18} className="text-honey-ink" />
                  Signup countries
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Estimated from the signup IP when available.
                </p>
                <div className="mt-4 space-y-3">
                  {(data?.countries || []).map((c) => (
                    <div key={c.country}>
                      <div className="flex justify-between text-sm">
                        <span>{countryName(c.country)}</span>
                        <span className="tabular-nums">{number(c.count)}</span>
                      </div>
                      <div className="neo-progress mt-1 h-1.5 rounded-full">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{
                            width: `${(c.count / Math.max(1, data?.new_users || 1)) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                  {!data?.countries.length && (
                    <p className="text-sm text-muted-foreground">
                      No signups in this period.
                    </p>
                  )}
                </div>
              </section>
            </div>
            <section className={`${panel} mt-5 p-5`}>
              <h2 className="font-semibold">Buyer purchase timelines</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Current memberships by purchase intent
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {Object.entries(TIMELINES)
                  .filter(([key]) => key !== "legacy")
                  .map(([key, label]) => (
                    <div key={key} className="neo-inset rounded-xl p-4">
                      <p className="text-sm text-muted-foreground">{label}</p>
                      <p className="mt-2 text-2xl font-semibold">
                        {number(
                          data?.intent?.find((item) => item.timeline === key)
                            ?.count ?? (data ? 0 : undefined),
                        )}
                      </p>
                    </div>
                  ))}
              </div>
            </section>
          </>
        )}
        {(tab === "Overview" || tab === "Buying groups") && (
          <section className={`${panel} mt-5 overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-3 p-5">
              <div>
                <h2 className="font-semibold">
                  {tab === "Overview"
                    ? "Recently active groups"
                    : "All buying groups"}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Most recent joins first · Times in IST
                </p>
              </div>
              {tab === "Overview" ? (
                <button
                  className="text-sm text-honey-ink"
                  onClick={() => setTab("Buying groups")}>
                  View all →
                </button>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <input
                    aria-label="Search groups"
                    placeholder="Search products or cities"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className={field}
                  />
                  <select
                    aria-label="Filter group timeline"
                    value={timeline}
                    onChange={(e) => setTimeline(e.target.value)}
                    className={field}>
                    <option value="">All timelines</option>
                    {Object.entries(TIMELINES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter group category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={field}>
                    <option value="">All categories</option>
                    {[
                      ...new Set(
                        data?.groups.map((g) => g.category).filter(Boolean),
                      ),
                    ].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter group status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className={field}>
                    <option value="">All statuses</option>
                    {Object.entries(GROUP_STATUSES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="divide-y divide-border border-t border-border lg:hidden">
              {(tab === "Overview"
                ? (data?.groups || []).slice(0, 8)
                : groups
              ).map((g) => (
                <button
                  key={g.id}
                  onClick={() => openGroup(g)}
                  className="block w-full p-4 text-left transition-colors active:bg-secondary">
                  <span className="flex items-center justify-between gap-4 font-semibold">
                    <span>{g.product}</span>
                    <span className="flex items-center gap-1.5 text-sm text-honey-ink">
                      <MessageSquare size={15} />
                      {g.messages}
                      <ChevronRight size={14} />
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {TIMELINES[g.timeline]} · {g.city || "Any city"} ·{" "}
                    {g.member_count}/{g.target_size} buyers
                  </span>
                  <span className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                    <span className="text-emerald-800">
                      {GROUP_STATUSES[g.status]}
                    </span>
                    {date(g.last_join)}
                  </span>
                </button>
              ))}
            </div>
            {tab === "Buying groups" && !groups.length && (
              <p className="p-4 text-center text-muted-foreground lg:hidden">
                No matching buying groups.
              </p>
            )}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="border-y border-border text-xs text-muted-foreground">
                  <tr>
                    {[
                      "Product / group",
                      "Timeline",
                      "Location",
                      "Members",
                      "Status",
                      "Last joined",
                      "Chat",
                    ].map((h) => (
                      <th className="px-4 py-3 font-medium" key={h}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(tab === "Overview"
                    ? (data?.groups || []).slice(0, 8)
                    : groups
                  ).map((g) => (
                    <tr
                      key={g.id}
                      onClick={() => openGroup(g)}
                      className="cursor-pointer border-b border-border/60 hover:bg-secondary/60">
                      <td className="px-4 py-4">
                        <p className="font-semibold">{g.product}</p>
                        <p className="text-xs text-muted-foreground">
                          {g.category || "Product"}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        {TIMELINES[g.timeline]}
                        {g.timeline === "legacy" && (
                          <p className="text-xs text-muted-foreground">
                            {Object.entries(g.timelines)
                              .map(
                                ([t, n]) =>
                                  `${TIMELINES[t as Timeline] || t}: ${n}`,
                              )
                              .join(" · ")}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4 capitalize">
                        {g.city || "Any city"}
                        <p className="text-xs text-muted-foreground">
                          {countryName(g.country)}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <span>
                          {g.member_count}/{g.target_size}
                        </span>
                        <div className="neo-progress mt-1 h-1.5 w-20 rounded-full">
                          <div
                            className="h-full rounded bg-primary"
                            style={{
                              width: `${Math.min(100, (g.member_count / g.target_size) * 100)}%`,
                            }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs ${g.status === "open" ? "bg-emerald-100 text-emerald-800" : g.status === "cancelled" ? "bg-rose-100 text-rose-800" : g.status === "completed" || g.status === "expired" ? "bg-secondary/60 text-muted-foreground" : "bg-accent/65 text-honey-ink"}`}>
                          {GROUP_STATUSES[g.status]}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-xs">{date(g.last_join)}</td>
                      <td className="px-4 py-4">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openGroup(g, "Chat");
                          }}
                          aria-label={`View chat for ${g.product}`}
                          className="flex items-center gap-2 rounded-lg bg-accent/65 px-2 py-2 text-honey-ink transition hover:bg-accent">
                          <MessageSquare size={15} />
                          {g.messages}
                          <ChevronRight size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!(tab === "Overview" ? data?.groups.length : groups.length) && (
                <p className="p-8 text-center text-sm text-muted-foreground">
                  No matching buying groups.
                </p>
              )}
            </div>
          </section>
        )}
        {tab === "Catalogue" && (
          <AdminCatalogue
            onChange={() => void load()}
            groups={data?.groups || []}
            onOpen={openGroup}
          />
        )}
        {tab === "Users" && (
          <AdminUsers
            groups={data?.groups || []}
            onOpenGroup={openGroup}
            refreshToken={data}
          />
        )}
        {tab === "Support" && (
          <section className="grid gap-3">
            {data?.tickets.map((t) => (
              <article key={t.id} className={`${panel} p-5`}>
                <div className="flex justify-between gap-2">
                  <h2 className="font-semibold">{t.name}</h2>
                  <p className="text-xs text-muted-foreground">
                    {date(t.created_at)}
                  </p>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t.email} · {t.phone}
                </p>
                <p className="mt-3 whitespace-pre-wrap break-words text-sm">
                  {t.message}
                </p>
              </article>
            ))}
            {!data?.tickets.length && (
              <p className={`${panel} p-10 text-center text-muted-foreground`}>
                No support requests.
              </p>
            )}
          </section>
        )}
        {activeGroup && (
          <GroupPanel
            key={activeGroup.id}
            group={activeGroup}
            initialTab={groupTab}
            close={() => setSelected(null)}
            refresh={load}
          />
        )}
      </main>
    </div>
  );
}
