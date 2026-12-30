"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Lenis from "lenis";
import { Send, BadgeCheck, ArrowDown } from "lucide-react";
import { AccountAvatar } from "@/components/account-avatar";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { useUnreadMessages } from "@/hooks/use-unread-messages";
type ChatProfile = { full_name: string | null; avatar_url: string | null };
type Message = {
  id: string;
  content: string;
  created_at: string;
  user_id: string;
  is_hive_leader?: boolean;
  profiles?: ChatProfile | null;
};
export function MessageBoard({
  productId,
  currentUserId,
  currentUserProfile,
  initialPage,
  isMember,
  groupId,
  canPost = true,
}: {
  productId: string;
  currentUserId: string | null;
  currentUserProfile?: ChatProfile | null;
  initialPage?: { messages: Message[] } | null;
  isMember: boolean;
  groupId?: string;
  canPost?: boolean;
}) {
  const [messages, setMessages] = useState<Message[]>(
    () => initialPage?.messages.slice(0, 50).reverse() || [],
  );
  const [loading, setLoading] = useState(!initialPage);
  const [more, setMore] = useState((initialPage?.messages.length || 0) > 50);
  const [olderLoading, setOlderLoading] = useState(false);
  const [error, setError] = useState(false);
  const [pending, setPending] = useState<Message | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const scroll = useRef<Lenis | null>(null);
  const { markAsRead } = useUnreadMessages();
  const endpoint = `/api/groups/${productId}/messages`;
  const anchor = useRef<{ height: number; top: number } | null>(null);
  const following = useRef(true);
  const lastSeen = useRef("");
  const [atEnd, setAtEnd] = useState(true);
  const [visible, setVisible] = useState(!isMember);
  const [inView, setInView] = useState(false);
  const posting = useRef(false);
  useEffect(() => {
    const box = list.current;
    if (!box) return;
    setVisible(!document.hidden);
    const observer = new IntersectionObserver(([entry]) =>
      setInView(entry.isIntersecting),
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  const loadedOlder = useRef(false);
  const initialLoaded = useRef(!!initialPage);
  const last = messages.at(-1);
  useEffect(() => {
    if (
      !last ||
      !inView ||
      !atEnd ||
      !visible ||
      lastSeen.current === last.id ||
      document.hidden
    )
      return;
    lastSeen.current = last.id;
    void markAsRead(productId);
  }, [last, inView, atEnd, visible, markAsRead, productId]);

  useEffect(() => {
    if (!isMember || !groupId) return;
    const supabase = createClient();
    const controller = new AbortController();
    let inFlight = false;
    let queued = false;
    async function refresh() {
      if (document.hidden || controller.signal.aborted) return;
      if (inFlight) {
        queued = true;
        return;
      }
      inFlight = true;
      try {
        const response = await fetch(endpoint, { signal: controller.signal });
        if (response.status === 403) setMessages([]);
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (data.groupId !== groupId) {
          setMessages([]);
          throw new Error();
        }
        const fresh: Message[] = data.messages;
        setMessages((current) => {
          // Keep older pages in memory and reconcile just the live window.
          if (!fresh.length || !data.hasMore) return fresh;
          if (!current.some((m) => m.id === fresh[0].id)) return fresh;
          const first = fresh[0];
          const earlier = current.filter(
            (m) =>
              m.created_at < first.created_at ||
              (m.created_at === first.created_at && m.id < first.id),
          );
          return [...earlier, ...fresh];
        });
        if (!loadedOlder.current || !data.hasMore) setMore(data.hasMore);
        setError(false);
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        inFlight = false;
        if (!controller.signal.aborted) setLoading(false);
        if (queued) {
          queued = false;
          void refresh();
        }
      }
    }
    const onVisible = () => {
      setVisible(!document.hidden);
      if (!document.hidden) void refresh();
    };
    const channel = supabase
      .channel(`discussion-${groupId}`)
      .on(
        "postgres_changes",
        {
          schema: "public",
          table: "group_messages",
          event: "*",
          filter: `group_id=eq.${groupId}`,
        },
        (event) => {
          if (
            event.eventType === "INSERT" &&
            posting.current &&
            event.new.user_id === currentUserId
          )
            return;
          void refresh();
        },
      )
      .subscribe();
    if (!initialLoaded.current) void refresh();
    // RLS can suppress events for removed messages.
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("hive-reload-chat", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("hive-reload-chat", refresh);
      void supabase.removeChannel(channel);
    };
  }, [endpoint, groupId, isMember, currentUserId]);
  useLayoutEffect(() => {
    const wrapper = list.current;
    const content = contentRef.current;
    if (!wrapper || !content) return;
    const lenis = new Lenis({
      wrapper,
      content,
      autoRaf: true,
      lerp: 0.18,
      smoothWheel: true,
      syncTouch: false,
      respectReducedMotion: true,
    });
    scroll.current = lenis;
    return () => {
      lenis.destroy();
      scroll.current = null;
    };
  }, [isMember]);

  useLayoutEffect(() => {
    const box = list.current;
    if (!box) return;
    let top: number | undefined;
    if (anchor.current) {
      top = anchor.current.top + box.scrollHeight - anchor.current.height;
      anchor.current = null;
    } else if (following.current) {
      top = box.scrollHeight;
    }
    // Keep pagination and automatic follow instantaneous so reading position
    // stays exact. Wheel gestures and the explicit latest-message action ease.
    if (top !== undefined) {
      if (scroll.current) {
        scroll.current.resize();
        scroll.current.scrollTo(top, { immediate: true, force: true });
      } else {
        box.scrollTop = top;
      }
    }
  }, [messages, pending]);
  async function loadOlder() {
    if (!messages.length || olderLoading) return;
    setOlderLoading(true);
    try {
      const first = messages[0];
      const cursor = new URLSearchParams({
        before: first.created_at,
        beforeId: first.id,
      });
      const response = await fetch(`${endpoint}?${cursor}`);
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (data.groupId !== groupId) throw new Error();
      const box = list.current;
      if (box)
        anchor.current = { height: box.scrollHeight, top: box.scrollTop };
      loadedOlder.current = true;
      setMessages((current) => {
        const ids = new Set(current.map((m) => m.id));
        return [
          ...data.messages.filter((m: Message) => !ids.has(m.id)),
          ...current,
        ];
      });
      setMore(data.hasMore);
    } catch {
      toast.error("Could not load older messages.");
    } finally {
      setOlderLoading(false);
    }
  }
  async function send(content: string) {
    following.current = true;
    setAtEnd(true);
    posting.current = true;
    setPending({
      id: "pending",
      content,
      created_at: new Date().toISOString(),
      user_id: currentUserId!,
      profiles: currentUserProfile,
    });
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, groupId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setMessages((current) =>
        current.some((m) => m.id === data.message.id)
          ? current
          : [...current, data.message],
      );
      return true;
    } catch {
      toast.error("Message could not be sent. Your text is in the composer.");
      return false;
    } finally {
      posting.current = false;
      setPending(null);
    }
  }
  if (!isMember)
    return (
      <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
        Join a buying group to participate in its discussion.
      </div>
    );
  return (
    <div className="overflow-hidden rounded-[1.5rem] border border-border bg-card shadow-soft">
      <div className="relative">
        <div
          ref={list}
          data-lenis-prevent
          tabIndex={0}
          role="region"
          aria-label="Group messages"
          onScroll={(event) => {
            const box = event.currentTarget;
            following.current =
              box.scrollHeight - box.scrollTop - box.clientHeight < 50;
            setAtEnd(following.current);
          }}
          style={{ overflowAnchor: "none" }}
          className="custom-scrollbar max-h-[min(60dvh,32rem)] min-h-52 overflow-y-auto overscroll-contain">
          <div ref={contentRef} className="space-y-4 p-3 sm:p-5">
            {more && (
              <button
                className="mx-auto block min-h-9 rounded-full px-3 text-xs font-semibold text-honey-ink hover:bg-accent/40"
                disabled={olderLoading}
                onClick={loadOlder}>
                {olderLoading ? "Loading…" : "Load older messages"}
              </button>
            )}
            {loading ? (
              <p className="text-center text-sm">Loading discussion…</p>
            ) : error && !messages.length ? (
              <button
                onClick={() => window.dispatchEvent(new Event("hive-reload-chat"))}
                className="text-sm underline">
                Could not load discussion. Try again.
              </button>
            ) : !messages.length && !pending ? (
              <p className="py-7 text-center text-sm text-muted-foreground">
                No messages yet. Say hello!
              </p>
            ) : (
              (pending ? [...messages, pending] : messages).map((m) => {
                const own = m.user_id === currentUserId && !m.is_hive_leader;
                const profile = m.profiles || (own ? currentUserProfile : null);
                const name = m.is_hive_leader
                  ? "HiveBuying Group Leader"
                  : profile?.full_name || (own ? "You" : "Buyer");
                return (
                  <div
                    key={m.id}
                    className={`flex items-end gap-2.5 ${own ? "flex-row-reverse" : ""}`}>
                    {m.is_hive_leader ? (
                      <span className="neo-gold grid h-8 w-8 shrink-0 place-items-center rounded-full" aria-hidden="true">
                        <BadgeCheck size={19} />
                      </span>
                    ) : (
                      <AccountAvatar name={name} url={profile?.avatar_url} small />
                    )}
                    <div className={`min-w-0 max-w-[calc(100%-2.625rem)] sm:max-w-[76%] ${own ? "text-right" : ""}`}>
                      {!own && (
                        <p className="mb-1 flex items-center gap-1 px-1 text-xs font-semibold text-foreground/90 [overflow-wrap:anywhere]">
                          {name}
                          {m.is_hive_leader && <BadgeCheck size={14} className="shrink-0 text-honey-ink" aria-label="Verified group leader" />}
                        </p>
                      )}
                      <div
                        className={`rounded-2xl px-3.5 py-2.5 text-left text-sm leading-relaxed [overflow-wrap:anywhere] ${m.is_hive_leader ? "rounded-bl-md border border-honey/50 bg-accent/70" : own ? "rounded-br-md bg-[#fbe3a0] text-primary-foreground" : "rounded-bl-md border border-border/70 bg-background"}`}>
                        <p className="whitespace-pre-wrap">{m.content}</p>
                        <time
                          dateTime={m.created_at}
                          suppressHydrationWarning
                          className="mt-1.5 block text-right text-[11px] leading-tight text-muted-foreground">
                          {m.id === "pending"
                            ? "Sending…"
                            : new Date(m.created_at).toLocaleString([], {
                                dateStyle: "short",
                                timeStyle: "short",
                              })}
                        </time>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
        {!atEnd && (
          <button
            type="button"
            aria-label="Scroll to latest messages"
            className="neo-control absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full text-honey-ink"
            onClick={() => {
              const box = list.current;
              if (!box) return;
              if (scroll.current) scroll.current.scrollTo("bottom");
              else box.scrollTop = box.scrollHeight;
            }}>
            <ArrowDown size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {canPost ? (
        <Composer send={send} sending={!!pending} />
      ) : (
        <p className="border-t p-3 text-center text-xs text-muted-foreground">
          This group&apos;s discussion is closed.
        </p>
      )}
    </div>
  );
}

// Keep keystrokes local so long discussions don't rerender with every letter.
function Composer({
  send,
  sending,
}: {
  send: (content: string) => Promise<boolean>;
  sending: boolean;
}) {
  const [text, setText] = useState("");
  return (
    <form
      className="flex items-center gap-2 border-t border-border bg-card p-3 sm:px-5 sm:py-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!text.trim() || sending) return;
        const draft = text;
        setText("");
        if (!(await send(draft)))
          setText((current) => (current ? draft + " " + current : draft));
      }}>
      <Input
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={1000}
        aria-label="Message"
        placeholder="Type a message…"
        className="min-w-0 flex-1 text-base sm:text-sm"
      />
      <Button
        size="icon"
        disabled={sending || !text.trim()}
        aria-label="Send message">
        <Send size={16} />
      </Button>
    </form>
  );
}
