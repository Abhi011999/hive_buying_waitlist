"use client";

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Search,
  Users,
} from "lucide-react";
import { AccountAvatar } from "@/components/account-avatar";
import {
  GROUP_STATUSES,
  TIMELINES,
  countryName,
  type GroupStatus,
  type Timeline,
} from "@/lib/groups";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Group } from "./dashboard";
import { filterField, type ReportingWindow } from "./filters";

type Account = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  country: string;
  groups: number;
  messages: number;
  location: {
    city: string | null;
    region: string | null;
    country: string;
    seen: string;
  } | null;
};
type JoinedGroup = {
  id: string;
  product: string;
  timeline: Timeline;
  buying_timeline: Timeline | null;
  city: string;
  member_city: string | null;
  country: string;
  status: GroupStatus;
  joined_at: string | null;
  active: boolean;
  joins: number | null;
  messages: number;
};
type Interaction = {
  product_id: string;
  product: string;
  action: "product_view" | "join_opened" | "timeline_selected";
  detail: string;
  last_at: string;
  occurrences: number;
};
type History = { groups: JoinedGroup[]; interactions: Interaction[] };
const date = (value?: string | null) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      })
    : "—";
const pageSize = 50;

export function AdminUsers({
  groups,
  onOpenGroup,
  refreshToken,
  days = 30,
  window,
  initialRecent = false,
  initialCountry = "",
  countries = [],
}: {
  groups: Group[];
  onOpenGroup: (group: Group) => void;
  refreshToken: unknown;
  days?: number;
  window?: ReportingWindow;
  initialRecent?: boolean;
  initialCountry?: string;
  countries?: string[];
}) {
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState(initialRecent);
  const [country, setCountry] = useState(initialCountry);
  const start = window?.start;
  const end = window?.end;
  const [offset, setOffset] = useState(0);
  const [result, setResult] = useState<{
    users: Account[];
    total: number;
  } | null>(null);
  const [selected, setSelected] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setFailed(false);
    const timer = setTimeout(
      async () => {
        try {
          const params = new URLSearchParams({
            users: "1",
            q: query,
            offset: String(offset),
            country,
          });
          if (recent && start && end) {
            params.set("since", start);
            params.set("until", end);
          }
          const response = await fetch(`/api/admin?${params}`, {
            signal: abort.signal,
          });
          if (!response.ok) throw new Error();
          const rows = await response.json();
          if (!abort.signal.aborted) {
            if (offset > 0 && offset >= rows.total) {
              setOffset(
                Math.max(0, Math.floor((rows.total - 1) / pageSize) * pageSize),
              );
            } else {
              setResult(rows);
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
  }, [query, offset, retry, refreshToken, recent, country, start, end]);

  return (
    <section className="neo-surface overflow-hidden rounded-[1.5rem]">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="font-semibold">
            {recent ? `New accounts · Last ${days} days` : "All accounts"}{" "}
            {result && (
              <span className="ml-1 text-honey-ink">{result.total}</span>
            )}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Select an account to see buying groups, messages and recent product
            activity.
          </p>
        </div>
      </div>
      <div className="space-y-3 px-4 pb-4 sm:px-5">
        <div className="flex flex-wrap gap-2">
          {[false, true].map((value) => (
            <button
              key={String(value)}
              aria-pressed={recent === value}
              onClick={() => {
                setRecent(value);
                setOffset(0);
                setResult(null);
              }}
              className={`min-h-10 rounded-full px-4 text-sm font-medium ${recent === value ? "neo-gold" : "neo-control"}`}>
              {value ? `Last ${days} days` : "All accounts"}
            </button>
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <label className="neo-inset flex min-w-0 items-center gap-2 rounded-xl px-3">
            <Search
              size={16}
              className="text-muted-foreground"
              aria-hidden="true"
            />
            <input
              aria-label="Search accounts"
              placeholder="Search name, email or phone…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOffset(0);
                setResult(null);
              }}
              className="min-h-11 w-full min-w-0 bg-transparent text-base outline-none sm:text-sm"
              maxLength={200}
            />
          </label>
          <select
            aria-label="Filter signup country"
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              setOffset(0);
              setResult(null);
            }}
            className={filterField}>
            <option value="">All signup countries</option>
            {[...new Set([...countries, initialCountry].filter(Boolean))]
              .sort((a, b) => countryName(a).localeCompare(countryName(b)))
              .map((code) => (
                <option key={code} value={code}>
                  {countryName(code)}
                </option>
              ))}
          </select>
        </div>
      </div>
      {failed && (
        <button
          onClick={() => setRetry((n) => n + 1)}
          className="p-5 text-destructive">
          Could not load accounts. Retry.
        </button>
      )}
      {loading && (
        <p role="status" className="px-5 pb-3 text-xs text-muted-foreground">
          Loading accounts…
        </p>
      )}
      {!failed && result && (
        <>
          <div className="divide-y divide-border border-t border-border">
            {result.users.map((account) => (
              <button
                key={account.id}
                onClick={() => setSelected(account)}
                className="grid w-full grid-cols-1 items-center gap-3 px-4 py-4 text-left transition hover:bg-secondary/60 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
                <div className="flex min-w-0 items-center gap-3">
                  <AccountAvatar name={account.name} url={account.avatar_url} />
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{account.name}</p>
                    <p className="break-all text-xs text-muted-foreground">
                      {account.email || account.phone || "Email unavailable"}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Joined {date(account.created_at)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-foreground/85 lg:flex-col">
                  <span className="flex items-center gap-1">
                    <Users size={15} className="text-honey-ink" />{" "}
                    {account.groups} current groups
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageSquare size={15} className="text-honey-ink" />{" "}
                    {account.messages} messages
                  </span>
                </div>
                <div className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-1">
                  <p>Signup: {countryName(account.country)}</p>
                  <p>
                    Latest:{" "}
                    {account.location
                      ? [
                          account.location.city,
                          account.location.region,
                          countryName(account.location.country),
                        ]
                          .filter(Boolean)
                          .join(", ")
                      : "Unknown"}
                  </p>
                  <p>Last sign-in: {date(account.last_sign_in_at)}</p>
                </div>
                <ChevronRight
                  size={18}
                  className="hidden text-honey-ink lg:block"
                />
              </button>
            ))}
            {!result.users.length && !loading && (
              <p className="p-8 text-center text-sm text-muted-foreground">
                No matching accounts.
              </p>
            )}
          </div>
          <div className="flex items-center justify-between border-t border-border p-4 text-xs text-muted-foreground">
            <span>
              {result.total ? offset + 1 : 0}–
              {Math.min(offset + pageSize, result.total)} of {result.total}
            </span>
            <div className="flex gap-2">
              <button
                aria-label="Previous accounts"
                disabled={loading || offset === 0}
                onClick={() => setOffset((n) => Math.max(0, n - pageSize))}
                className="rounded-lg border border-border p-2 disabled:opacity-35">
                <ChevronLeft size={16} />
              </button>
              <button
                aria-label="Next accounts"
                disabled={loading || offset + pageSize >= result.total}
                onClick={() => setOffset((n) => n + pageSize)}
                className="rounded-lg border border-border p-2 disabled:opacity-35">
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </>
      )}
      {selected && (
        <AccountHistory
          key={selected.id}
          account={selected}
          close={() => setSelected(null)}
          openGroup={(id) => {
            const group = groups.find((g) => g.id === id);
            if (group) {
              setSelected(null);
              onOpenGroup(group);
            }
          }}
        />
      )}
    </section>
  );
}

function AccountHistory({
  account,
  close,
  openGroup,
}: {
  account: Account;
  close: () => void;
  openGroup: (id: string) => void;
}) {
  const [history, setHistory] = useState<History | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    fetch(`/api/admin?user=${account.id}`, { signal: abort.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!data) throw new Error();
        if (!abort.signal.aborted) {
          setHistory(data);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!abort.signal.aborted) setFailed(true);
      });
    return () => abort.abort();
  }, [account.id, retry]);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}>
      <DialogContent className="max-h-[88dvh] w-[96vw] max-w-3xl overflow-y-auto rounded-2xl border-border bg-background p-5 text-foreground sm:p-6">
        <DialogHeader className="pr-7 text-left">
          <div className="flex items-center gap-3">
            <AccountAvatar name={account.name} url={account.avatar_url} />
            <div className="min-w-0">
              <DialogTitle className="break-words">{account.name}</DialogTitle>
              <DialogDescription className="break-all text-muted-foreground">
                {account.email || account.phone || "Email unavailable"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-2">
          {[
            ["Current groups", account.groups],
            ["Total groups with activity", history?.groups.length ?? "—"],
            ["Messages sent", account.messages],
          ].map(([label, value]) => (
            <div key={label} className="neo-control rounded-xl p-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 text-2xl font-semibold">{value}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Account created {date(account.created_at)} · Last sign-in{" "}
          {date(account.last_sign_in_at)}
        </p>
        {failed && (
          <button
            onClick={() => setRetry((n) => n + 1)}
            className="text-sm text-destructive">
            Could not load activity. Retry.
          </button>
        )}
        {!history && !failed && (
          <p className="text-sm text-muted-foreground">
            Loading account activity…
          </p>
        )}
        {history && (
          <>
            <section>
              <h3 className="mb-3 font-semibold">Group history</h3>
              <div className="divide-y divide-border rounded-xl border border-border">
                {history.groups.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => openGroup(g.id)}
                    className="flex w-full items-center gap-2 p-3 text-left hover:bg-secondary/60">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        {g.product}{" "}
                        <span className="ml-2 text-xs font-normal text-honey-ink">
                          {g.active
                            ? "Current member"
                            : g.joined_at
                              ? "Former member"
                              : "Chat participant"}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {GROUP_STATUSES[g.status]} ·{" "}
                        {TIMELINES[g.buying_timeline || g.timeline]} ·{" "}
                        {g.member_city || g.city || countryName(g.country)}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {g.joined_at
                          ? `Last joined ${date(g.joined_at)} · ${g.joins || 1} joins · `
                          : ""}
                        {g.messages} messages · {g.id.slice(0, 8)}
                      </p>
                    </div>
                    <ChevronRight size={16} className="text-honey-ink" />
                  </button>
                ))}
                {!history.groups.length && (
                  <p className="p-4 text-sm text-muted-foreground">
                    No recorded group activity.
                  </p>
                )}
              </div>
            </section>
            <section>
              <h3 className="mb-1 font-semibold">Product interactions</h3>
              <p className="mb-3 text-xs text-muted-foreground">
                Product views, join forms and selected purchase timelines
                recorded from this update.
              </p>
              <div className="divide-y divide-border rounded-xl border border-border">
                {history.interactions.map((item) => (
                  <div
                    key={`${item.product_id}-${item.action}-${item.detail}`}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                    <div>
                      <p className="font-semibold">{item.product}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.action === "product_view"
                          ? "Viewed product"
                          : item.action === "join_opened"
                            ? "Opened buying preferences"
                            : `Selected ${TIMELINES[item.detail as Timeline] || item.detail}`}{" "}
                        · {item.occurrences} recorded
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {date(item.last_at)}
                    </span>
                  </div>
                ))}
                {!history.interactions.length && (
                  <p className="p-4 text-sm text-muted-foreground">
                    No recorded product interactions yet.
                  </p>
                )}
              </div>
            </section>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
