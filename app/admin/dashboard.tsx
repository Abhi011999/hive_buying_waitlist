"use client";
import {
  useState,
  useRef,
  useEffect,
  useMemo,
  useCallback,
  useLayoutEffect,
} from "react";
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
  Moon,
  Sun,
  UserRoundPlus,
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
import { AdminMemberships } from "./memberships";
import { ChatInbox, QuickChats, type ChatScope } from "./chat-inbox";
import { filterField, isActiveGroup } from "./filters";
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
  messages_in_period?: number;
  last_message_at?: string | null;
  last_message?: string | null;
  last_message_leader?: boolean;
  timelines: Record<string, number>;
};
type Snapshot = {
  window_start?: string;
  window_end?: string;
  account_countries?: string[];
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
const field = filterField;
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
  const [country, setCountry] = useState("");
  const [sort, setSort] = useState("joined");
  const [userRecent, setUserRecent] = useState(false);
  const [userCountry, setUserCountry] = useState("");
  const [membershipMode, setMembershipMode] = useState<"recent" | "current">(
    "recent",
  );
  const [membershipTimeline, setMembershipTimeline] = useState("");
  const [chatScope, setChatScope] = useState<ChatScope>("all");
  const [dark, setDark] = useState(false);
  useLayoutEffect(() => {
    const root = document.documentElement;
    let saved = false;
    try {
      saved = localStorage.getItem("hive-admin-theme") === "dark";
    } catch {
      // Theme selection still works if browser storage is unavailable.
    }
    if (saved) root.dataset.adminTheme = "dark";
    setDark(saved);
    return () => {
      delete root.dataset.adminTheme;
    };
  }, []);
  function toggleTheme() {
    const next = !dark;
    setDark(next);
    if (next) document.documentElement.dataset.adminTheme = "dark";
    else delete document.documentElement.dataset.adminTheme;
    try {
      localStorage.setItem("hive-admin-theme", next ? "dark" : "light");
    } catch {
      // Keep the selected theme for this visit.
    }
  }
  function navigate(name: string, filter?: string) {
    if (name === "Buying groups") {
      setQuery("");
      setTimeline("");
      setCategory("");
      setCountry("");
      setStatus(filter || "");
      setSort("joined");
    }
    if (name === "Users") {
      setUserRecent(filter === "recent");
      setUserCountry("");
    }
    if (name === "Memberships") {
      setMembershipMode(filter && filter !== "recent" ? "current" : "recent");
      setMembershipTimeline(filter && filter !== "recent" ? filter : "");
    }
    if (name === "Chats")
      setChatScope(
        filter === "recent" ? "recent" : filter === "active" ? "active" : "all",
      );
    setTab(name);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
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
      (data?.groups || [])
        .filter(
          (g) =>
            (!query ||
              `${g.product} ${g.category} ${g.city} ${countryName(g.country)}`
                .toLowerCase()
                .includes(query.toLowerCase())) &&
            (!timeline || g.timeline === timeline) &&
            (!status ||
              (status === "active" ? isActiveGroup(g) : g.status === status)) &&
            (!category || g.category === category) &&
            (!country || (g.country || "Unknown") === country),
        )
        .sort((a, b) =>
          sort === "members"
            ? b.member_count - a.member_count
            : sort === "messages"
              ? b.messages - a.messages
              : sort === "newest"
                ? Date.parse(b.created_at) - Date.parse(a.created_at)
                : (Date.parse(b.last_join || "") || 0) -
                  (Date.parse(a.last_join || "") || 0),
        ),
    [data, query, timeline, status, category, country, sort],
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
    ["Chats", MessageSquare],
    ["Memberships", UserRoundPlus],
    ["Catalogue", Package],
    ["Users", Users],
    ["Support", Inbox],
  ] as const;
  const reportWindow = useMemo(() => {
    if (data?.window_start && data?.window_end) {
      return { start: data.window_start, end: data.window_end };
    }
    const now = Date.now();
    return {
      start: new Date(now - days * 86400000).toISOString(),
      end: new Date(now).toISOString(),
    };
  }, [data, days]);
  const reportDays = Math.round(
    (Date.parse(reportWindow.end) - Date.parse(reportWindow.start)) / 86400000,
  );
  const metrics = [
    {
      label: "Total accounts",
      value: data?.total_users,
      icon: Users,
      detail: "All accounts",
      action: () => navigate("Users"),
    },
    {
      label: "New accounts",
      value: data?.new_users,
      icon: Activity,
      detail: `Last ${reportDays} days`,
      action: () => navigate("Users", "recent"),
    },
    {
      label: "Active groups",
      value: data?.active_groups,
      icon: Layers3,
      detail: "Current groups",
      action: () => navigate("Buying groups", "active"),
    },
    {
      label: "New memberships",
      value: data?.recent_joins,
      icon: UserRoundPlus,
      detail: `Last ${reportDays} days`,
      action: () => navigate("Memberships", "recent"),
    },
    {
      label: "Chat messages",
      value: data?.messages,
      icon: MessageSquare,
      detail: `Last ${reportDays} days`,
      action: () => navigate("Chats", "recent"),
    },
  ];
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
      <aside className="neo-surface relative z-10 rounded-b-[1.5rem] p-4 sm:p-5 lg:sticky lg:top-4 lg:m-4 lg:flex lg:h-[calc(100dvh-2rem)] lg:w-[15rem] lg:shrink-0 lg:flex-col lg:rounded-[1.5rem]">
        <Link href="/" className="flex items-center gap-2 pb-5">
          <img
            src="/hive-buying-black-logo.svg"
            alt="HiveBuying"
            className="admin-brand h-8 w-auto max-w-[135px]"
          />
          <span className="rounded border border-honey/50 px-1.5 py-0.5 text-[10px] text-honey-ink">
            ADMIN
          </span>
        </Link>
        <nav
          aria-label="Admin navigation"
          className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:min-h-0 lg:grid-cols-1 lg:content-start lg:overflow-y-auto lg:pb-2">
          {navigation.map(([name, Icon]) => (
            <button
              key={name}
              aria-pressed={tab === name}
              onClick={() => navigate(name)}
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
        <div className="mt-auto hidden shrink-0 pt-4 text-xs text-muted-foreground lg:block">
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
                  Chats:
                    "Search and open group conversations, reply and moderate.",
                  Memberships:
                    "Track recent joins and current buyer memberships.",
                  Support: "Recent requests from buyers",
                  Catalogue:
                    "Recent groups, product activity and catalogue management",
                }[tab]
              }
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              aria-pressed={dark}
              onClick={toggleTheme}
              className={field + " flex items-center gap-2"}>
              {dark ? <Sun size={17} /> : <Moon size={17} />}
              <span className="text-xs font-semibold">
                {dark ? "Light" : "Dark"}
              </span>
            </button>
            {["Overview", "Users", "Memberships", "Chats"].includes(tab) && (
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
          <div className="admin-error mb-5 rounded-xl border p-4 text-sm">
            {error}
          </div>
        )}
        {tab === "Overview" && (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
              {metrics.map(
                ({ label, value, icon: Icon, detail, action }, index) => (
                  <button
                    type="button"
                    key={label}
                    onClick={action}
                    disabled={loading && loadedDays.current !== days}
                    className={`${panel} admin-metric group min-w-0 p-4 text-left disabled:opacity-60 first:col-span-2 sm:p-5 lg:first:col-span-1 ${index === 0 ? "border-honey/40 bg-accent/40" : ""}`}>
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground">
                      <span>{label}</span>
                      <span className="neo-control grid h-9 w-9 shrink-0 place-items-center rounded-xl text-honey-ink">
                        <Icon size={17} aria-hidden="true" />
                      </span>
                    </div>
                    <p className="mt-3 text-4xl font-semibold tabular-nums tracking-tight">
                      {number(value)}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-1 text-xs text-muted-foreground">
                      <span>{detail}</span>
                      <ArrowUpRight
                        size={16}
                        className="shrink-0 text-honey-ink motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                ),
              )}
            </div>
            <div className="mt-5 grid items-start gap-4 xl:grid-cols-[1.3fr_1fr]">
              <div className="space-y-4">
                <section className={`${panel} p-5`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-semibold">Signups & group joins</h2>
                    <div className="flex gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <i className="h-2 w-2 rounded bg-primary" />
                        Signups
                      </span>
                      <span className="flex items-center gap-1">
                        <i className="h-2 w-2 rounded admin-join-bar" />
                        Joins
                      </span>
                    </div>
                  </div>
                  <div className="relative mt-5 flex h-44 items-end gap-[min(0.3vw,3px)] border-b border-border admin-chart-grid">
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
                          className="flex-1 rounded-t admin-join-bar"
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
                      <button
                        key={c.country}
                        onClick={() => {
                          navigate("Users", "recent");
                          setUserCountry(c.country);
                        }}
                        className="block w-full rounded-lg py-1 text-left hover:bg-secondary/50"
                        aria-label={`View new accounts from ${countryName(c.country)}`}>
                        <div className="flex justify-between text-sm">
                          <span>{countryName(c.country)}</span>
                          <span className="tabular-nums">
                            {number(c.count)}
                          </span>
                        </div>
                        <div className="neo-progress mt-1 h-1.5 overflow-hidden rounded-full">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{
                              width: `${Math.min(100, (c.count / Math.max(1, data?.new_users || 1)) * 100)}%`,
                            }}
                          />
                        </div>
                      </button>
                    ))}
                    {!data?.countries.length && (
                      <p className="text-sm text-muted-foreground">
                        No signups in this period.
                      </p>
                    )}
                  </div>
                </section>
              </div>
              <QuickChats
                groups={data?.groups || []}
                onOpen={(group) => openGroup(group, "Chat")}
                onViewAll={() => navigate("Chats")}
              />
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
                    <button
                      key={key}
                      onClick={() => navigate("Memberships", key)}
                      className="neo-control group rounded-xl p-4 text-left hover:border-honey/50">
                      <p className="text-sm text-muted-foreground">{label}</p>
                      <p className="mt-2 flex items-center justify-between text-2xl font-semibold tabular-nums">
                        {number(
                          data?.intent?.find((item) => item.timeline === key)
                            ?.count ?? (data ? 0 : undefined),
                        )}
                        <ArrowUpRight
                          size={16}
                          className="text-honey-ink"
                          aria-hidden="true"
                        />
                      </p>
                    </button>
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
                    ? "Recent group joins"
                    : status === "active"
                      ? "Active buying groups"
                      : "Buying groups"}
                </h2>
                <p
                  className="mt-1 text-xs text-muted-foreground"
                  aria-live="polite">
                  {tab === "Overview"
                    ? "Most recent joins first"
                    : `${groups.length} matching groups`}{" "}
                  · Times in IST
                </p>
              </div>
              {tab === "Overview" ? (
                <button
                  className="text-sm text-honey-ink"
                  onClick={() => navigate("Buying groups")}>
                  View all →
                </button>
              ) : (
                <div className="flex min-w-0 flex-wrap gap-2">
                  <input
                    aria-label="Search groups"
                    placeholder="Search products or cities…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className={field + " w-full sm:w-auto"}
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
                    <option value="active">Active groups</option>
                    {Object.entries(GROUP_STATUSES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter group country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className={field}>
                    <option value="">All countries</option>
                    {[
                      ...new Set(
                        (data?.groups || []).map((g) => g.country || "Unknown"),
                      ),
                    ]
                      .sort()
                      .map((code) => (
                        <option key={code} value={code}>
                          {countryName(code)}
                        </option>
                      ))}
                  </select>
                  <select
                    aria-label="Sort groups"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                    className={field}>
                    <option value="joined">Latest joins</option>
                    <option value="newest">Newest groups</option>
                    <option value="members">Most buyers</option>
                    <option value="messages">Most messages</option>
                  </select>
                  <button
                    className="rounded-xl px-3 text-sm text-honey-ink"
                    onClick={() => navigate("Buying groups")}>
                    Clear filters
                  </button>
                </div>
              )}
            </div>
            <div className="divide-y divide-border border-t border-border lg:hidden">
              {(tab === "Overview"
                ? (data?.groups || []).slice(0, 8)
                : groups
              ).map((g) => (
                <div key={g.id} className="flex w-full items-start gap-2 p-4">
                  <button
                    onClick={() => openGroup(g)}
                    className="min-w-0 flex-1 text-left">
                    <span className="block font-semibold">{g.product}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {TIMELINES[g.timeline]} · {g.city || "Any city"} ·{" "}
                      {g.member_count}/{g.target_size} buyers
                    </span>
                    <span className="mt-2 block text-xs text-honey-ink">
                      {GROUP_STATUSES[g.status]}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {date(g.last_join)}
                    </span>
                  </button>
                  <button
                    onClick={() => openGroup(g, "Chat")}
                    aria-label={`View chat for ${g.product}`}
                    className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-accent/65 px-3 text-sm text-honey-ink">
                    <MessageSquare size={15} /> {g.messages}{" "}
                    <ChevronRight size={14} />
                  </button>
                </div>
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
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openGroup(g);
                          }}
                          className="text-left font-semibold hover:text-honey-ink">
                          {g.product}
                        </button>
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
                          className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs ${g.status === "open" ? "admin-status-positive" : g.status === "cancelled" ? "admin-status-negative" : g.status === "completed" || g.status === "expired" ? "bg-secondary/60 text-muted-foreground" : "bg-accent/65 text-honey-ink"}`}>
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
        {tab === "Chats" && (
          <ChatInbox
            key={chatScope}
            groups={data?.groups || []}
            days={reportDays}
            initialScope={chatScope}
            onOpen={(group) => openGroup(group, "Chat")}
          />
        )}
        {tab === "Memberships" && (
          <AdminMemberships
            key={`${membershipMode}-${membershipTimeline}`}
            groups={data?.groups || []}
            days={reportDays}
            window={reportWindow}
            initialMode={membershipMode}
            initialTimeline={membershipTimeline}
            onOpen={openGroup}
            refreshToken={data}
          />
        )}
        {tab === "Users" && (
          <AdminUsers
            key={`${userRecent}-${userCountry}`}
            days={reportDays}
            window={reportWindow}
            initialRecent={userRecent}
            initialCountry={userCountry}
            countries={
              data?.account_countries ||
              data?.countries.map((c) => c.country) ||
              []
            }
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
