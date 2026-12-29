"use client";
import { useState, useEffect, useMemo, useCallback } from "react";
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
  Trash2,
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
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AdminCatalogue } from "./catalogue";
type Group = {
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
type Chat = {
  id: string;
  author: string;
  content: string;
  created_at: string;
  removed_at: string | null;
};
const number = (v: number | undefined) =>
  v == null ? "—" : new Intl.NumberFormat("en-IN").format(v);
const date = (v: string | null) =>
  v
    ? new Date(v).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
const field =
  "rounded-lg border border-white/10 bg-[#1a2226] px-3 py-2 text-sm text-white/80 outline-none focus:border-amber-300/60";
const panel = "rounded-2xl border border-white/10 bg-[#222b30]";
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
  const [days, setDays] = useState(30);
  const [tab, setTab] = useState("Overview");
  const [query, setQuery] = useState("");
  const [timeline, setTimeline] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Group | null>(null);
  const [members, setMembers] = useState<
    {
      user_id: string;
      name: string;
      joined_at: string;
      buying_timeline: Timeline;
      city: string;
      country: string;
    }[]
  >([]);
  const [chat, setChat] = useState<Chat[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin?days=${days}`);
      if (!res.ok) throw new Error();
      setData(await res.json());
      setError(null);
    } catch {
      setError("Dashboard data could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [days]);
  useEffect(() => {
    void load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);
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
  async function fetchChat(g: Group, older = false) {
    setChatLoading(true);
    setChatError(false);
    try {
      const params = new URLSearchParams({ group: g.id });
      if (older && chat.length) {
        const last = chat[chat.length - 1];
        params.set("before", last.created_at);
        params.set("beforeId", last.id);
      }
      const res = await fetch(`/api/admin?${params}`);
      if (!res.ok) throw new Error();
      const rows: Chat[] = await res.json();
      setChat((prev) => (older ? [...prev, ...rows] : rows));
      setHasMore(rows.length === 50);
    } catch {
      setChatError(true);
    } finally {
      setChatLoading(false);
    }
  }
  async function action(body: Record<string, string>) {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      toast.error("Action failed");
      return false;
    }
    await load();
    return true;
  }
  function openGroup(g: Group) {
    setSelected(g);
    setMembers([]);
    void fetch(`/api/admin?group=${g.id}&members=1`)
      .then((res) => (res.ok ? res.json() : []))
      .then(setMembers)
      .catch(() => {});
    setChat([]);
    void fetchChat(g);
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
  const max = Math.max(
    1,
    ...(data?.daily || []).flatMap((d) => [d.users, d.joins]),
  );
  return (
    <div className="min-h-screen bg-[#1a2226] text-[#e4e9eb] md:flex">
      <aside className="border-b border-white/10 bg-[#20292d] p-5 md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:border-b-0 md:border-r">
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
        <nav className="flex gap-2 overflow-auto md:flex-col">
          {navigation.map(([name, Icon]) => (
            <button
              key={name}
              onClick={() => setTab(name)}
              className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm ${tab === name ? "bg-amber-300/10 text-amber-300" : "text-white/65 hover:bg-white/5"}`}>
              <Icon size={18} />
              {name}
            </button>
          ))}
        </nav>
        <div className="hidden text-xs text-white/50 md:absolute md:bottom-5 md:block">
          <p className="max-w-48 truncate">{email}</p>
          <Link className="mt-3 inline-block text-amber-300" href="/profile">
            Back to site ↗
          </Link>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 pb-24 pt-6 sm:px-7 lg:px-10">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wide text-amber-300">
              HIVEBUYING OPERATIONS
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              {tab}
            </h1>
            <p className="mt-1 text-sm text-white/55">
              Monitor buyer demand, group activity and conversations.
            </p>
          </div>
          <div className="flex gap-2">
            <select
              aria-label="Reporting window"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className={field}>
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
              <option value={365}>Last year</option>
            </select>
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
                <div key={label} className={`${panel} p-4`}>
                  <div className="flex items-center justify-between gap-1 text-xs text-white/55">
                    {label}
                    <Icon size={17} className="text-amber-300" />
                  </div>
                  <p className="mt-4 text-3xl font-semibold tabular-nums">
                    {number(value)}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-5 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
              <section className={`${panel} p-5`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold">Daily signups & group joins</h2>
                  <div className="flex gap-3 text-xs text-white/60">
                    <span className="flex items-center gap-1">
                      <i className="h-2 w-2 rounded bg-amber-300" />
                      Signups
                    </span>
                    <span className="flex items-center gap-1">
                      <i className="h-2 w-2 rounded bg-slate-400" />
                      Joins
                    </span>
                  </div>
                </div>
                <div className="relative mt-5 flex h-44 items-end gap-1 border-b border-white/10">
                  {(data?.daily || []).map((d) => (
                    <div
                      key={d.day}
                      title={`${d.day}: ${d.users} signups, ${d.joins} joins`}
                      className="flex h-full min-w-0 flex-1 items-end gap-px">
                      <div
                        className="flex-1 rounded-t bg-amber-300"
                        style={{ height: `${(d.users / max) * 100}%` }}
                      />
                      <div
                        className="flex-1 rounded-t bg-slate-400"
                        style={{ height: `${(d.joins / max) * 100}%` }}
                      />
                    </div>
                  ))}
                </div>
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
                  Country is recorded during signup where available.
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
                  Ordered by most recent membership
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
            <div className="overflow-x-auto">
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
                        <span className="whitespace-nowrap rounded-full bg-amber-300/10 px-2 py-1 text-xs text-amber-200">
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
                          className="flex items-center gap-2 text-amber-300">
                          <MessageSquare size={15} />
                          {g.messages}
                          <ChevronRight size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!groups.length && (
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
                Latest 50 accounts in the reporting window
              </p>
            </div>
            <div className="overflow-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="border-y border-white/10 text-white/50">
                  <tr>
                    {["Account", "Country", "Joined"].map((h) => (
                      <th key={h} className="p-4 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data?.recent_users.map((u) => (
                    <tr key={u.id} className="border-b border-white/5">
                      <td className="p-4">{u.email || u.phone || "User"}</td>
                      <td className="p-4">{countryName(u.country)}</td>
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
        <Dialog
          open={!!activeGroup}
          onOpenChange={(open) => {
            if (!open) setSelected(null);
          }}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{activeGroup?.product}</DialogTitle>
              <DialogDescription>
                {activeGroup &&
                  `${TIMELINES[activeGroup.timeline]} · ${activeGroup.city || "Any city"} · ${activeGroup.member_count} members · ${GROUP_STATUSES[activeGroup.status]}`}
              </DialogDescription>
            </DialogHeader>
            {activeGroup && (
              <>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span>Lifecycle</span>
                  {["open", "coordinating", "completed", "cancelled"].map(
                    (s) => (
                      <Button
                        key={s}
                        variant={
                          activeGroup.status === s ? "default" : "outline"
                        }
                        size="sm"
                        onClick={() => {
                          if (
                            s === "cancelled" &&
                            !confirm("Cancel this group?")
                          )
                            return;
                          void action({
                            action: "status",
                            id: activeGroup.id,
                            status: s,
                          });
                        }}>
                        {GROUP_STATUSES[s as GroupStatus]}
                      </Button>
                    ),
                  )}
                </div>
                <p className="text-xs text-foreground/60">
                  Target date: {date(activeGroup.closes_at)} · Latest join:{" "}
                  {date(activeGroup.last_join)}
                </p>
                <details className="rounded-xl border p-3">
                  <summary className="cursor-pointer text-sm font-semibold">
                    Current members ({activeGroup.member_count})
                  </summary>
                  <div className="mt-3 max-h-60 space-y-2 overflow-auto">
                    {members.map((m) => (
                      <div
                        key={m.user_id}
                        className="rounded-lg bg-muted p-2 text-sm">
                        <p className="font-medium">{m.name}</p>
                        <p className="text-xs text-foreground/60">
                          {TIMELINES[m.buying_timeline]} ·{" "}
                          {m.city || "Any city"} · {countryName(m.country)} ·{" "}
                          {date(m.joined_at)}
                        </p>
                      </div>
                    ))}
                  </div>
                </details>
                <h3 className="font-semibold">Group conversation</h3>
                {chatError && (
                  <p className="text-sm text-red-300">
                    Unable to load conversation.
                  </p>
                )}
                <div className="space-y-2">
                  {chat.map((m) => (
                    <div key={m.id} className="rounded-lg border p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold">{m.author}</p>
                          <p className="text-xs text-foreground/50">
                            {date(m.created_at)}
                          </p>
                        </div>
                        {m.removed_at ? (
                          <span className="text-xs text-red-300">Removed</span>
                        ) : (
                          <button
                            title="Remove message"
                            className="text-red-300"
                            onClick={async () => {
                              if (
                                confirm(
                                  "Remove this message from the group?",
                                ) &&
                                (await action({
                                  action: "removeMessage",
                                  id: m.id,
                                }))
                              ) {
                                toast.success("Message removed");
                                await fetchChat(activeGroup);
                              }
                            }}>
                            <Trash2 size={17} />
                          </button>
                        )}
                      </div>
                      <p className="mt-2 break-words text-sm">{m.content}</p>
                    </div>
                  ))}
                </div>
                {chatLoading && (
                  <p className="text-sm text-foreground/60">
                    Loading conversation…
                  </p>
                )}
                {!chat.length && !chatLoading && !chatError && (
                  <p className="text-sm text-foreground/60">No messages yet.</p>
                )}
                {hasMore && (
                  <Button
                    variant="outline"
                    disabled={chatLoading}
                    onClick={() => fetchChat(activeGroup, true)}>
                    Load older messages
                  </Button>
                )}
              </>
            )}
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}
