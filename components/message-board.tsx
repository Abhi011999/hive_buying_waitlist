"use client";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Send } from "lucide-react";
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
  profiles?: { full_name: string | null; avatar_url: string | null } | null;
};
export function MessageBoard({
  productId,
  currentUserId,
  isMember,
  groupId,
  canPost = true,
}: {
  productId: string;
  currentUserId: string | null;
  isMember: boolean;
  groupId?: string;
  canPost?: boolean;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [olderLoading, setOlderLoading] = useState(false);
  const [error, setError] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const { markAsRead } = useUnreadMessages();
  const endpoint = `/api/groups/${productId}/messages`;
  const pageCount = useRef(1);
  const requestVersion = useRef(0);
  const scrollAnchor = useRef<{ height: number; top: number } | null>(null);
  const followLatest = useRef(true);
  const refresh = useCallback(async () => {
    const version = ++requestVersion.current;
    try {
      let result: Message[] = [];
      let hasMore = true;
      for (let index = 0; index < pageCount.current && hasMore; index++) {
        const first = result[0];
        const cursor = first
          ? `?${new URLSearchParams({ before: first.created_at, beforeId: first.id })}`
          : "";
        const response = await fetch(`${endpoint}${cursor}`);
        if (!response.ok) throw new Error();
        const data = await response.json();
        result = [...(data.messages || []), ...result];
        hasMore = data.hasMore;
      }
      if (version !== requestVersion.current) return;
      const box = list.current;
      followLatest.current =
        !box || box.scrollHeight - box.scrollTop - box.clientHeight < 70;
      setMessages(result);
      setMore(hasMore);
      setError(false);
      await markAsRead(productId);
    } catch {
      if (version === requestVersion.current) setError(true);
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, [endpoint, productId, markAsRead]);
  useEffect(() => {
    if (!isMember || !groupId) return;
    pageCount.current = 1;
    setLoading(true);
    setMessages([]);
    void refresh();
    const supabase = createClient();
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
        () => void refresh(),
      )
      .subscribe();
    const timer = setInterval(refresh, 30000);
    return () => {
      requestVersion.current += 1;
      clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [groupId, isMember, refresh]);
  useLayoutEffect(() => {
    const box = list.current;
    if (!box) return;
    if (scrollAnchor.current) {
      box.scrollTop =
        scrollAnchor.current.top +
        box.scrollHeight -
        scrollAnchor.current.height;
      scrollAnchor.current = null;
    } else if (followLatest.current) {
      box.scrollTop = box.scrollHeight;
    }
  }, [messages]);
  async function loadOlder() {
    if (!messages.length || olderLoading) return;
    const box = list.current;
    if (box)
      scrollAnchor.current = { height: box.scrollHeight, top: box.scrollTop };
    setOlderLoading(true);
    pageCount.current += 1;
    await refresh();
    setOlderLoading(false);
  }
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setText("");
      await refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Message could not be sent",
      );
    } finally {
      setSending(false);
    }
  }
  if (!isMember)
    return (
      <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-foreground/60">
        Join a buying group to participate in its discussion.
      </div>
    );
  return (
    <div className="rounded-2xl border bg-card">
      <div
        ref={list}
        className="max-h-96 min-h-52 space-y-3 overflow-y-auto p-4">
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
        ) : error ? (
          <button onClick={refresh} className="text-sm underline">
            Could not load discussion. Try again.
          </button>
        ) : !messages.length ? (
          <p className="py-7 text-center text-sm text-foreground/50">
            No messages yet. Say hello!
          </p>
        ) : (
          messages.map((m) => {
            const own = m.user_id === currentUserId;
            return (
              <div key={m.id} className={`flex ${own ? "justify-end" : ""}`}>
                <div
                  className={`max-w-[85%] break-words rounded-xl px-4 py-2 ${own ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                  {!own && (
                    <p className="text-xs font-semibold opacity-75">
                      {m.profiles?.full_name || "Buyer"}
                    </p>
                  )}
                  <p className="text-sm">{m.content}</p>
                  <p className="text-[10px] opacity-60">
                    {new Date(m.created_at).toLocaleString([], {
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
        <form onSubmit={send} className="flex gap-2 border-t p-3">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            placeholder="Type a message…"
          />
          <Button
            size="icon"
            disabled={sending || !text.trim()}
            aria-label="Send message">
            <Send size={16} />
          </Button>
        </form>
      ) : (
        <p className="border-t p-3 text-center text-xs text-foreground/60">
          This group&apos;s discussion is closed.
        </p>
      )}
    </div>
  );
}
