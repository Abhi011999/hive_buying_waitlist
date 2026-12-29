"use client";
import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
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
import { AccountAvatar } from "./account-avatar";
import { GroupPanel } from "./group-panel";
import { AdminCatalogue } from "./catalogue";
export type Group = {
  id: string;
  product: string;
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
  recent_users: {
    id: string;
    email: string | null;
    name?: string;
    avatar_url?: string | null;
    phone: string | null;
    created_at: string;
    country: string;
  }[];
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
  "rounded-lg border border-white/10 bg-[#1a2226] px-3 py-2 text-sm text-white/80 outline-none focus:border-amber-300/60";
const panel = "rounded-2xl border border-white/10 bg-[#1e292e] shadow-sm";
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
  const loadedDays = useRef(initial ? 30 : null);
  const generation = useRef(0);
  const [locations, setLocations] = useState<
    Record<
      string,
      {
        city: string | null;
        region: string | null;
        country: string;
        seen: string;
      }
    >
  >({});
  const [locationsFailed, setLocationsFailed] = useState(false);
  useEffect(() => {
    if (tab !== "Users" || !data?.recent_users.length) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ locations: "1" });
    for (const user of data.recent_users) params.append("id", user.id);
    fetch(`/api/admin?${params}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((rows) => {
        if (!controller.signal.aborted) {
          setLocations(rows);
          setLocationsFailed(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setLocationsFailed(true);
      });
    return () => controller.abort();
  }, [tab, data]);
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
  function openGroup(group: Group) {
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
    <div className="min-h-screen bg-[#141c20] text-[#f0f4f5] lg:flex">
      <aside className="border-b border-white/10 bg-[#192328] p-5 lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-r">
        <Link href="/" className="flex items-center gap-2 pb-5">
          <img
            src="/hive-buying-white-logo.svg"
            alt="HiveBuying"
            className="h-8 w-auto"
          />
          <span className="rounded border border-amber-300/30 px-1.5 py-0.5 text-[10px] text-amber-300">
            ADMIN
          </span>
        </Link>
        <nav className="flex gap-2 overflow-auto lg:flex-col">
          {navigation.map(([name, Icon]) => (
            <button
              key={name}
              onClick={() => setTab(name)}
              className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm ${tab === name ? "bg-amber-300 font-semibold text-[#172023]" : "text-white/65 hover:bg-white/5"}`}>
              <Icon size={18} />
              {name}
            </button>
          ))}
          <a
            href="https://vercel.com/abhis-projects-c3b78491/hive-buying-waitlist/analytics"
            target="_blank"
            rel="noopener noreferrer"
            className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm text-white/65 hover:bg-white/5">
            <ArrowUpRight size={18} />
            Vercel Analytics
          </a>
        </nav>
        <div className="hidden text-xs text-white/50 lg:absolute lg:bottom-5 lg:block">
          <p className="max-w-48 truncate">{email}</p>
          <Link className="mt-3 inline-block text-amber-300" href="/profile">
            Back to site ↗
          </Link>
        </div>
      </aside>
      <main className="mx-auto min-w-0 max-w-[1500px] flex-1 px-4 pb-24 pt-6 sm:px-7 lg:px-10">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wide text-amber-300">
              HiveBuying / Admin
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              {tab}
            </h1>
            <p className="mt-1 text-sm text-white/55">
              {
                {
                  Overview: "Signups, group activity and purchase plans",
                  "Buying groups":
                    "Select a group to read chat, view members or manage its status.",
                  Users:
                    "Signup country and approximate location at last sign-in",
                  Support: "Recent requests from buyers",
                  Catalogue: "Manage products and categories",
                }[tab]
              }
            </p>
          </div>
          <div className="flex gap-2">
            {(tab === "Overview" || tab === "Users") && (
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
          <div className="mb-5 rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200">
            {error}
          </div>
        )}
        {tab === "Overview" && (
          <>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
              {metrics.map(([label, value, Icon]) => (
                <div
                  key={label}
                  className={`${panel} p-4 first:col-span-2 first:border-amber-200/25 first:bg-gradient-to-br first:from-[#49402a] first:to-[#262e2d] xl:first:col-span-1`}>
                  <div className="flex items-center justify-between gap-1 text-xs text-white/55">
                    {label}
                    <Icon size={17} className="text-amber-300" />
                  </div>
                  <p className="mt-4 text-4xl font-semibold tabular-nums">
                    {number(value)}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-5 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
              <section className={`${panel} p-5`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold">Signups & group joins</h2>
                  <div className="flex gap-3 text-xs text-white/60">
                    <span className="flex items-center gap-1">
                      <i className="h-2 w-2 rounded bg-amber-300" />
                      Signups
                    </span>
                    <span className="flex items-center gap-1">
                      <i className="h-2 w-2 rounded bg-teal-300/70" />
                      Joins
                    </span>
                  </div>
                </div>
                <div className="relative mt-5 flex h-44 items-end gap-[min(0.3vw,3px)] border-b border-white/10 bg-[repeating-linear-gradient(to_top,transparent_0,transparent_43px,rgba(255,255,255,0.06)_43px,rgba(255,255,255,0.06)_44px)]">
                  {series.map((d) => (
                    <button
                      key={d.day}
                      aria-label={`${d.day} · ${d.users} signups · ${d.joins} joins`}
                      onFocus={() => setPoint(d.day)}
                      onClick={() => setPoint(d.day)}
                      onMouseEnter={() => setPoint(d.day)}
                      className="flex h-full min-w-0 flex-1 items-end gap-px hover:bg-white/10 focus:bg-white/10">
                      <div
                        className="flex-1 rounded-t bg-amber-300"
                        style={{ height: `${(d.users / max) * 100}%` }}
                      />
                      <div
                        className="flex-1 rounded-t bg-teal-300/70"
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
                      className="mt-2 text-center text-xs text-white/80">
                      {d.day} · {d.users} signups · {d.joins} joins
                    </p>
                  ))}
                <div className="mt-2 flex justify-between text-xs text-white/40">
                  <span>{data?.daily[0]?.day}</span>
                  <span>{data?.daily.at(-1)?.day}</span>
                </div>
              </section>
              <section className={`${panel} p-5`}>
                <h2 className="flex items-center gap-2 font-semibold">
                  <Globe2 size={18} className="text-amber-300" />
                  Signup countries
                </h2>
                <p className="mt-1 text-xs text-white/50">
                  Estimated from the signup IP when available.
                </p>
                <div className="mt-4 space-y-3">
                  {(data?.countries || []).map((c) => (
                    <div key={c.country}>
                      <div className="flex justify-between text-sm">
                        <span>{countryName(c.country)}</span>
                        <span className="tabular-nums">{number(c.count)}</span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-white/5">
                        <div
                          className="h-full rounded-full bg-amber-300/70"
                          style={{
                            width: `${(c.count / Math.max(1, data?.new_users || 1)) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                  {!data?.countries.length && (
                    <p className="text-sm text-white/50">
                      No signups in this period.
                    </p>
                  )}
                </div>
              </section>
            </div>
            <section className={`${panel} mt-5 p-5`}>
              <h2 className="font-semibold">Buyer purchase timelines</h2>
              <p className="mt-1 text-xs text-white/50">
                Current memberships by purchase intent
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {Object.entries(TIMELINES)
                  .filter(([key]) => key !== "legacy")
                  .map(([key, label]) => (
                    <div
                      key={key}
                      className="rounded-xl border border-white/10 p-4">
                      <p className="text-sm text-white/60">{label}</p>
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
                <p className="mt-1 text-xs text-white/50">
                  Most recent joins first · Times in IST
                </p>
              </div>
              {tab === "Overview" ? (
                <button
                  className="text-sm text-amber-300"
                  onClick={() => setTab("Buying groups")}>
                  View all →
                </button>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <input
                    placeholder="Search products or cities"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className={field}
                  />
                  <select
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
            <div className="divide-y divide-white/10 border-t border-white/10 lg:hidden">
              {(tab === "Overview"
                ? (data?.groups || []).slice(0, 8)
                : groups
              ).map((g) => (
                <button
                  key={g.id}
                  onClick={() => openGroup(g)}
                  className="block w-full p-4 text-left transition-colors active:bg-white/10">
                  <span className="flex items-center justify-between gap-4 font-semibold">
                    <span>{g.product}</span>
                    <span className="flex items-center gap-1.5 text-sm text-amber-300">
                      <MessageSquare size={15} />
                      {g.messages}
                      <ChevronRight size={14} />
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-white/60">
                    {TIMELINES[g.timeline]} · {g.city || "Any city"} ·{" "}
                    {g.member_count}/{g.target_size} buyers
                  </span>
                  <span className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-white/60">
                    <span className="text-teal-200">
                      {GROUP_STATUSES[g.status]}
                    </span>
                    {date(g.last_join)}
                  </span>
                </button>
              ))}
            </div>
            {tab === "Buying groups" && !groups.length && (
              <p className="p-4 text-center text-white/60 lg:hidden">
                No matching buying groups.
              </p>
            )}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="border-y border-white/10 text-xs text-white/50">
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
                      className="cursor-pointer border-b border-white/5 hover:bg-white/5">
                      <td className="px-4 py-4">
                        <p className="font-semibold">{g.product}</p>
                        <p className="text-xs text-white/50">
                          {g.category || "Product"}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        {TIMELINES[g.timeline]}
                        {g.timeline === "legacy" && (
                          <p className="text-xs text-white/50">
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
                        <p className="text-xs text-white/50">
                          {countryName(g.country)}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <span>
                          {g.member_count}/{g.target_size}
                        </span>
                        <div className="mt-1 h-1 w-20 rounded bg-white/10">
                          <div
                            className="h-full rounded bg-amber-300"
                            style={{
                              width: `${Math.min(100, (g.member_count / g.target_size) * 100)}%`,
                            }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs ${g.status === "open" ? "bg-teal-300/10 text-teal-200" : g.status === "cancelled" ? "bg-rose-300/10 text-rose-200" : g.status === "completed" || g.status === "expired" ? "bg-white/5 text-white/60" : "bg-amber-300/10 text-amber-200"}`}>
                          {GROUP_STATUSES[g.status]}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-xs">{date(g.last_join)}</td>
                      <td className="px-4 py-4">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openGroup(g);
                          }}
                          aria-label={`View chat for ${g.product}`}
                          className="flex items-center gap-2 rounded-lg bg-amber-300/10 px-2 py-2 text-amber-300 transition hover:bg-amber-300/20">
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
                <p className="p-8 text-center text-sm text-white/50">
                  No matching buying groups.
                </p>
              )}
            </div>
          </section>
        )}
        {tab === "Catalogue" && <AdminCatalogue onChange={() => void load()} />}
        {tab === "Users" && (
          <section className={`${panel} overflow-hidden`}>
            <div className="p-5">
              <h2 className="font-semibold">Recent accounts</h2>
              <p className="mt-1 text-xs text-white/50">
                Latest 50 signups in this period · Approximate IP location ·
                Times in IST
              </p>
            </div>
            <div className="overflow-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="border-y border-white/10 text-white/50">
                  <tr>
                    {[
                      "Account",
                      "Signup country",
                      "Latest location",
                      "Joined",
                    ].map((h) => (
                      <th key={h} className="p-4 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data?.recent_users.map((u) => (
                    <tr key={u.id} className="border-b border-white/5">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <AccountAvatar
                            name={u.name || u.email || u.phone || "User"}
                            url={u.avatar_url}
                          />
                          <div className="min-w-0">
                            <p className="break-words font-semibold">
                              {u.name || "User"}
                            </p>
                            <p className="break-all text-xs text-white/75">
                              {u.email || u.phone || "Email unavailable"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">{countryName(u.country)}</td>
                      <td className="p-4">
                        {locationsFailed ? (
                          "Unavailable"
                        ) : locations[u.id] ? (
                          <>
                            <span>
                              {[
                                locations[u.id].city,
                                locations[u.id].region,
                                countryName(locations[u.id].country),
                              ]
                                .filter(Boolean)
                                .join(", ")}
                            </span>
                            <span className="mt-1 block text-xs text-white/50">
                              {date(locations[u.id].seen)}
                            </span>
                          </>
                        ) : (
                          "Unknown"
                        )}
                      </td>
                      <td className="p-4">{date(u.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data?.recent_users.length && (
              <p className="p-8 text-center text-white/50">
                No recent accounts.
              </p>
            )}
          </section>
        )}
        {tab === "Support" && (
          <section className="grid gap-3">
            {data?.tickets.map((t) => (
              <article key={t.id} className={`${panel} p-5`}>
                <div className="flex justify-between gap-2">
                  <h2 className="font-semibold">{t.name}</h2>
                  <p className="text-xs text-white/55">{date(t.created_at)}</p>
                </div>
                <p className="mt-1 text-xs text-white/55">
                  {t.email} · {t.phone}
                </p>
                <p className="mt-3 whitespace-pre-wrap break-words text-sm">
                  {t.message}
                </p>
              </article>
            ))}
            {!data?.tickets.length && (
              <p className={`${panel} p-10 text-center text-white/50`}>
                No support requests.
              </p>
            )}
          </section>
        )}
        {activeGroup && (
          <GroupPanel
            key={activeGroup.id}
            group={activeGroup}
            close={() => setSelected(null)}
            refresh={load}
          />
        )}
      </main>
    </div>
  );
}
