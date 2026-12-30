"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  MessageCircle,
  Settings2,
  Trash2,
  Users,
  RefreshCw,
  Send,
  BadgeCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  GROUP_STATUSES,
  TIMELINES,
  countryName,
  type GroupStatus,
  type Timeline,
} from "@/lib/groups";
import { AccountAvatar } from "./account-avatar";
import type { Group } from "./dashboard";

type Chat = {
  id: string;
  author: string;
  user_id?: string;
  email?: string | null;
  avatar_url?: string | null;
  is_hive_leader?: boolean;
  content: string;
  created_at: string;
  removed_at: string | null;
};
type Member = {
  user_id: string;
  name: string;
  email?: string | null;
  avatar_url?: string | null;
  phone?: string | null;
  joined_at: string;
  messages?: number;
  buying_timeline: Timeline;
  city: string;
  country: string;
};
const tabs = [
  ["Chat", MessageCircle],
  ["Members", Users],
  ["Settings", Settings2],
] as const;
const effects = {
  open: "Resume collecting buyers and allow messages. An expired deadline will restart.",
  coordinating:
    "Stop new joins and keep the conversation open for existing buyers.",
  completed:
    "Close the group to new buyers and make the conversation read-only.",
  cancelled:
    "Cancel this group, stop new joins and make the conversation read-only.",
};
type Choice = keyof typeof effects;
type Change = { status: Choice; expected: GroupStatus } | { message: Chat };
const day = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});
const clock = new Intl.DateTimeFormat("en-IN", {
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});
const primary =
  "rounded-xl bg-amber-300 px-4 py-2.5 font-semibold text-[#172023] hover:bg-amber-200 disabled:opacity-50";
const secondary =
  "rounded-xl border border-white/15 px-4 py-2.5 hover:bg-white/5";
export function GroupPanel({
  group,
  close,
  refresh,
  initialTab = "Chat",
}: {
  group: Group;
  close: () => void;
  refresh: () => Promise<void>;
  initialTab?: "Chat" | "Members" | "Settings";
}) {
  const [tab, setTab] = useState<string>(initialTab);
  const [chat, setChat] = useState<Chat[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [membersLoaded, setMembersLoaded] = useState(false);
  const [sending, setSending] = useState(false);
  const canPost = ["open", "target_reached", "coordinating"].includes(
    group.status,
  );
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [change, setChange] = useState<Change | null>(null);
  const [saving, setSaving] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const anchor = useRef<number | null>(null);

  const [reload, setReload] = useState(0);
  const [cursor, setCursor] = useState<Chat | null>(null);
  const memberVersion = tab === "Members" ? group.member_count : 0;
  const chatVersion = tab === "Chat" && !cursor ? group.messages : 0;
  useEffect(() => {
    if (tab === "Settings") return;
    const abort = new AbortController();

    const params = new URLSearchParams({ group: group.id });
    if (tab === "Members") params.set("members", "1");
    else if (cursor) {
      params.set("before", cursor.created_at);
      params.set("beforeId", cursor.id);
    }
    setLoading(true);
    setError(false);
    fetch(`/api/admin?${params}`, { signal: abort.signal })
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((rows) => {
        if (abort.signal.aborted) return;
        if (tab === "Members") {
          setMembers(rows);
          setMembersLoaded(true);
          return;
        }
        const box = list.current;
        anchor.current =
          cursor && box
            ? box.scrollHeight - box.scrollTop
            : box && box.scrollHeight - box.scrollTop - box.clientHeight > 60
              ? -1
              : null;
        const chronological = rows.reverse();
        setChat((prev) =>
          cursor ? [...chronological, ...prev] : chronological,
        );
        setMore(rows.length === 50);
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [group.id, tab, cursor, reload, memberVersion, chatVersion]);
  useLayoutEffect(() => {
    const box = list.current;
    if (box && anchor.current !== -1)
      box.scrollTop = box.scrollHeight - (anchor.current ?? 0);
    anchor.current = -1;
  }, [chat]);
  async function sendMessage(content: string) {
    if (sending || !canPost) return false;
    setSending(true);
    try {
      const response = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sendMessage", id: group.id, content }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        toast.error(body?.error || "Could not send message.");
        if (response.status === 409) await refresh();
        return false;
      }
      setCursor(null);
      setReload((value) => value + 1);
      void refresh();
      return true;
    } catch {
      toast.error("Could not send message. Your draft is preserved.");
      return false;
    } finally {
      setSending(false);
    }
  }
  async function confirmChange() {
    if (!change || saving) return;
    setSaving(true);
    try {
      const body =
        "status" in change
          ? { action: "status", id: group.id, ...change }
          : { action: "removeMessage", id: change.message.id };
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.status === 409) {
        toast.error("The group changed. Review its latest status.");
        setChoice(null);
        setChange(null);
        await refresh();
        return;
      }
      if (!res.ok) throw new Error();
      if ("status" in change) {
        const result = await res.json();
        toast.success(
          `Group updated · ${GROUP_STATUSES[result.status as GroupStatus]}`,
        );
        setChoice(null);
      } else {
        setChat((prev) =>
          prev.map((m) =>
            m.id === change.message.id
              ? { ...m, removed_at: new Date().toISOString() }
              : m,
          ),
        );
        toast.success("Message removed");
      }
      setChange(null);
      await refresh();
    } catch {
      toast.error("Update failed. Please try again.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving && !sending) close();
      }}>
      <DialogContent
        className="flex h-[min(90dvh,760px)] w-[96vw] max-w-3xl flex-col gap-0 overflow-hidden rounded-2xl border-white/10 bg-[#182125] p-0 text-sm text-white shadow-2xl"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          list.current?.focus();
        }}>
        <DialogHeader className="bg-[#222e33] p-5 pr-12 text-left sm:p-6 sm:pr-12">
          <DialogTitle className="break-words text-xl">
            {group.product}
          </DialogTitle>
          <DialogDescription className="text-white/65">
            {[
              GROUP_STATUSES[group.status],
              TIMELINES[group.timeline],
              group.city,
              group.country && countryName(group.country),
            ]
              .filter(Boolean)
              .join(" · ")}
          </DialogDescription>
          <div className="grid grid-cols-3 gap-2 pt-3">
            {[
              [
                "Current buyers",
                membersLoaded && tab === "Members"
                  ? members.length
                  : group.member_count,
              ],
              ["Target buyers", group.target_size],
              ["Messages", group.messages],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-xl border border-white/10 bg-[#192328] px-3 py-2">
                <p className="text-[11px] text-white/60">{label}</p>
                <p className="mt-1 text-xl font-semibold tabular-nums">
                  {value}
                </p>
              </div>
            ))}
          </div>
          <p className="text-xs text-white/50">
            Created{" "}
            {group.created_at ? day.format(new Date(group.created_at)) : "—"} ·
            Group {group.id.slice(0, 8)}
          </p>
        </DialogHeader>
        <div className="flex shrink-0 border-b border-white/10 bg-[#222e33] px-2">
          {tabs.map(([name, Icon]) => (
            <button
              key={name}
              aria-pressed={tab === name}
              className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 py-3 text-xs font-medium transition-colors sm:text-sm ${tab === name ? "border-amber-300 text-amber-300" : "border-transparent text-white/60 hover:text-white"}`}
              onClick={() => {
                if (name !== tab) {
                  setTab(name);
                  setCursor(null);
                  setChoice(null);
                  setError(false);
                }
              }}>
              <Icon size={15} />
              {name}
              {name === "Members" && ` (${group.member_count})`}
            </button>
          ))}
        </div>
        {error && tab !== "Settings" && (
          <button
            onClick={() => setReload((n) => n + 1)}
            className="p-3 text-rose-300">
            Could not load {tab.toLowerCase()}. Try again
          </button>
        )}
        {tab === "Chat" && (
          <>
            <div
              ref={list}
              tabIndex={0}
              aria-label="Group conversation"
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 outline-none [overflow-anchor:none] sm:px-6">
              {more && chat.length > 0 && (
                <button
                  className="mx-auto block rounded-full bg-white/5 px-4 py-2 text-xs text-amber-200"
                  disabled={loading}
                  onClick={() => setCursor(chat[0])}>
                  Earlier messages
                </button>
              )}
              {loading && !chat.length && (
                <p role="status" className="p-4 text-center text-white/60">
                  Loading conversation…
                </p>
              )}
              {!loading && !error && !chat.length && (
                <div className="grid h-full place-content-center justify-items-center gap-3 text-white/55">
                  <MessageCircle size={32} />
                  No messages yet
                </div>
              )}
              {chat.map((m, i) => {
                const previous = chat[i - 1];
                const stamp = new Date(m.created_at);
                const divider =
                  !previous ||
                  day.format(stamp) !==
                    day.format(new Date(previous.created_at));
                const start =
                  divider ||
                  (previous.user_id || previous.author) !==
                    (m.user_id || m.author) ||
                  !!previous.is_hive_leader !== !!m.is_hive_leader ||
                  stamp.valueOf() - Date.parse(previous.created_at) > 300000;
                return (
                  <div key={m.id}>
                    {divider && (
                      <div className="my-4 flex items-center gap-4 text-xs text-white/55">
                        <span className="h-px flex-1 bg-white/10" />
                        {day.format(stamp)}
                        <span className="h-px flex-1 bg-white/10" />
                      </div>
                    )}
                    <div
                      className={`group flex items-end gap-2 ${start ? "mt-4" : "mt-1"}`}>
                      <div className="w-8 shrink-0 self-start">
                        {start && (
                          <AccountAvatar
                            name={m.author}
                            url={m.avatar_url}
                            small
                          />
                        )}
                      </div>
                      <div
                        className={`min-w-0 max-w-[75%] rounded-2xl rounded-tl-sm px-3.5 py-2 ${m.is_hive_leader ? "border border-amber-300/25 bg-amber-300/10" : "bg-[#2a393f]"}`}>
                        {start && (
                          <div className="mb-1">
                            <p className="break-words text-xs font-semibold text-amber-200">
                              {m.author}
                            </p>
                            {m.is_hive_leader && (
                              <p className="flex items-center gap-1 text-xs text-amber-200">
                                <BadgeCheck size={14} /> HiveBuying Group Leader
                              </p>
                            )}
                            {m.email && m.email !== m.author && (
                              <p className="break-all text-xs text-white/70">
                                {m.email}
                              </p>
                            )}
                          </div>
                        )}
                        <p
                          className={`whitespace-pre-wrap [overflow-wrap:anywhere] ${m.removed_at ? "text-white/50 line-through" : ""}`}>
                          {m.content}
                        </p>
                        <p className="mt-1 text-right text-[11px] text-white/55">
                          {m.removed_at && "Removed · "}
                          {clock.format(stamp)}
                        </p>
                      </div>
                      {!m.removed_at && (
                        <button
                          disabled={saving || loading}
                          onClick={() => setChange({ message: m })}
                          aria-label={`Remove message by ${m.author}`}
                          className="rounded-lg p-2 text-white/50 hover:bg-rose-400/10 hover:text-rose-300 sm:opacity-60 sm:focus:opacity-100 sm:group-hover:opacity-100">
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {canPost ? (
              <LeaderComposer send={sendMessage} sending={sending} />
            ) : (
              <p className="border-t border-white/10 px-5 py-3 text-center text-xs text-white/60">
                Discussion is closed. Change its status to resume replies.
              </p>
            )}
            <div className="flex items-center justify-between border-t border-white/10 px-5 py-3 text-xs text-white/60">
              Moderator view · IST
              <div className="flex gap-4">
                <button
                  className="flex items-center gap-1"
                  disabled={loading || saving}
                  onClick={() => {
                    setCursor(null);
                    setReload((v) => v + 1);
                  }}>
                  <RefreshCw size={14} />
                  Refresh
                </button>
                <button
                  className="flex items-center gap-1 text-amber-300"
                  onClick={() =>
                    list.current?.scrollTo({
                      top: list.current.scrollHeight,
                      behavior: "smooth",
                    })
                  }>
                  Latest
                  <ChevronDown size={14} />
                </button>
              </div>
            </div>
          </>
        )}
        {tab === "Members" && (
          <div className="min-h-0 overflow-y-auto px-5 py-2">
            {membersLoaded && (
              <div className="flex items-center justify-between py-3">
                <p className="text-sm font-semibold">
                  {members.length} current{" "}
                  {members.length === 1 ? "buyer" : "buyers"}
                </p>
                <button
                  className="flex items-center gap-1 text-xs text-amber-300"
                  onClick={() => {
                    setReload((value) => value + 1);
                    void refresh();
                  }}
                  disabled={loading}>
                  <RefreshCw size={14} /> Refresh
                </button>
              </div>
            )}
            {loading && <p className="py-5">Loading members…</p>}
            {!loading && !members.length && !error && (
              <p className="py-5">No current members</p>
            )}
            {members.map((m) => (
              <div
                key={m.user_id}
                className="flex items-start gap-3 border-b border-white/10 py-4">
                <AccountAvatar name={m.name} url={m.avatar_url} />
                <div className="min-w-0">
                  <p className="break-words font-semibold">{m.name}</p>
                  <p className="break-all text-xs text-white/75">
                    {m.email || m.phone || "Email unavailable"}
                  </p>
                  <p className="mt-1 text-xs text-white/60">
                    {TIMELINES[m.buying_timeline]} · {m.city || "Any city"} ·{" "}
                    {countryName(m.country)} · Joined{" "}
                    {day.format(new Date(m.joined_at))}
                  </p>
                  <p className="mt-1 text-xs text-amber-200">
                    {m.messages ?? 0} messages sent in this group
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
        {tab === "Settings" && (
          <div className="min-h-0 overflow-y-auto p-5 sm:p-7">
            <p className="flex items-center gap-2 text-white/65">
              <CalendarDays size={16} />
              {group.closes_at
                ? `Target date · ${day.format(new Date(group.closes_at))}`
                : "No deadline"}
            </p>
            <h3 className="mt-6 text-lg font-semibold">Group lifecycle</h3>
            <p className="mb-4 text-white/60">
              Currently {GROUP_STATUSES[group.status].toLowerCase()}
            </p>
            <div className="space-y-2">
              {(Object.keys(effects) as Choice[])
                .filter(
                  (s) =>
                    s !== group.status &&
                    !(s === "open" && group.status === "target_reached"),
                )
                .map((s) => (
                  <label
                    key={s}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${choice === s ? "border-amber-300/70 bg-amber-300/5" : "border-white/10 hover:bg-white/5"}`}>
                    <input
                      className="mt-1 accent-amber-300"
                      type="radio"
                      name="status"
                      checked={choice === s}
                      onChange={() => setChoice(s)}
                    />
                    <span>
                      {s === "coordinating"
                        ? "Start coordination"
                        : GROUP_STATUSES[s]}
                      <span className="mt-1 block text-xs text-white/60">
                        {effects[s]}
                      </span>
                    </span>
                  </label>
                ))}
            </div>
            <button
              className={primary + " mt-5"}
              disabled={!choice || choice === group.status || saving}
              onClick={() =>
                choice && setChange({ status: choice, expected: group.status })
              }>
              Review change
            </button>
          </div>
        )}
        <Dialog
          open={!!change}
          onOpenChange={(open) => {
            if (!open && !saving) setChange(null);
          }}>
          <DialogContent className="w-[92vw] rounded-2xl bg-[#222e33] text-white">
            <DialogHeader>
              <DialogTitle>
                {change && "status" in change
                  ? "Confirm status change"
                  : "Remove message?"}
              </DialogTitle>
              <DialogDescription className="text-white/75">
                {group.product} · {group.member_count} members
              </DialogDescription>
            </DialogHeader>
            {change &&
              ("status" in change ? (
                <div>
                  <p className="font-semibold text-amber-200">
                    {GROUP_STATUSES[change.expected]} →{" "}
                    {GROUP_STATUSES[change.status]}
                  </p>
                  <p className="mt-2 text-sm">{effects[change.status]}</p>
                </div>
              ) : (
                <div>
                  <p className="line-clamp-3 break-words text-sm">
                    {change.message.content}
                  </p>
                  <p className="mt-3 text-xs text-white/60">
                    Buyers will no longer see this message.
                  </p>
                </div>
              ))}
            <div className="flex justify-end gap-2 text-sm">
              <button
                className={secondary}
                disabled={saving}
                onClick={() => setChange(null)}>
                Go back
              </button>
              <button
                className={primary}
                disabled={saving}
                onClick={confirmChange}>
                {saving
                  ? "Saving…"
                  : change && "status" in change
                    ? "Confirm change"
                    : "Remove message"}
              </button>
            </div>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}

function LeaderComposer({
  send,
  sending,
}: {
  send: (content: string) => Promise<boolean>;
  sending: boolean;
}) {
  const [draft, setDraft] = useState("");
  return (
    <form
      className="shrink-0 border-t border-white/10 bg-[#222e33] px-4 py-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const content = draft.trim();
        if (!content || sending) return;
        if (await send(content))
          setDraft((current) => (current === draft ? "" : current));
      }}>
      <p className="mb-2 flex items-center gap-1.5 text-xs text-amber-200">
        <BadgeCheck size={15} /> Reply as HiveBuying Group Leader
      </p>
      <div className="flex items-end gap-2">
        <textarea
          aria-label="Group leader message"
          className="min-w-0 flex-1 resize-none rounded-xl border border-white/10 bg-[#182125] p-3 text-base text-white outline-none focus:border-amber-300/60 sm:text-sm"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Send an update to the group…"
          rows={2}
          maxLength={1000}
        />
        <button
          className={primary + " flex items-center gap-2"}
          disabled={sending || !draft.trim()}>
          <Send size={16} />
          {sending ? "Sending" : "Send"}
        </button>
      </div>
    </form>
  );
}
