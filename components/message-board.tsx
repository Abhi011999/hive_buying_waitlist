"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Send, BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { useUnreadMessages } from "@/hooks/use-unread-messages";
type Message = {
  id: string;
  content: string;
  created_at: string;
  user_id: string;
  is_hive_leader?: boolean;
  profiles?: { full_name: string | null; avatar_url: string | null } | null;
};
export function MessageBoard({
  productId,
  currentUserId,
  initialPage,
  isMember,
  groupId,
  canPost = true,
}: {
  productId: string;
  currentUserId: string | null;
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
    const box = list.current;
    if (!box) return;
    if (anchor.current) {
      box.scrollTop =
        anchor.current.top + box.scrollHeight - anchor.current.height;
      anchor.current = null;
    } else if (following.current) box.scrollTop = box.scrollHeight;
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
    <div className="rounded-[1.5rem] neo-surface overflow-hidden">
      <div
        ref={list}
        onScroll={(event) => {
          const box = event.currentTarget;
          following.current =
            box.scrollHeight - box.scrollTop - box.clientHeight < 50;
          setAtEnd(following.current);
        }}
        style={{ overflowAnchor: "none" }}
        className="custom-scrollbar max-h-96 min-h-52 space-y-3 overflow-y-auto p-4 sm:p-5">
        {more && (
          <button
            className="mx-auto block text-xs underline"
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
            return (
              <div key={m.id} className={`flex ${own ? "justify-end" : ""}`}>
                <div
                  className={`max-w-[85%] break-words rounded-xl px-4 py-2 ${m.is_hive_leader ? "border border-honey/45 bg-accent shadow-soft" : own ? "neo-gold" : "neo-control"}`}>
                  {m.is_hive_leader ? (
                    <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold">
                      <BadgeCheck size={15} className="text-honey-ink" />
                      HiveBuying Group Leader
                    </p>
                  ) : (
                    !own && (
                      <p className="text-xs font-semibold opacity-75">
                        {m.profiles?.full_name || "Buyer"}
                      </p>
                    )
                  )}
                  <p className="text-sm">{m.content}</p>
                  <p
                    suppressHydrationWarning
                    className="text-[10px] opacity-60">
                    {m.id === "pending"
                      ? "Sending…"
                      : new Date(m.created_at).toLocaleString([], {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                  </p>
                </div>
              </div>
            );
          })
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
      className="flex gap-2 border-t border-border bg-card p-3"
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
        placeholder="Type a message…"
        className="text-base sm:text-sm"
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
