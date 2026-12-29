"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import { createClient } from "@/lib/supabase/client";
type Counts = {
  unreadCounts: Record<string, number>;
  totalUnread: number;
  loading: boolean;
  refetch: () => Promise<void>;
  markAsRead: (productId: string) => Promise<void>;
};
const Context = createContext<Counts>({
  unreadCounts: {},
  totalUnread: 0,
  loading: true,
  refetch: async () => {},
  markAsRead: async () => {},
});
export function useUnreadMessages() {
  return useContext(Context);
}
export function UnreadMessagesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [data, setData] = useState({
    unreadCounts: {} as Record<string, number>,
    totalUnread: 0,
  });
  const [loading, setLoading] = useState(true);
  const refetch = useCallback(async () => {
    try {
      const res = await fetch("/api/groups/unread");
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const supabase = createClient();
    const refresh = () => {
      void refetch();
    };
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      setTimeout(refresh, 0);
    });
    const channel = supabase
      .channel("hive-unread")
      .on(
        "postgres_changes",
        { schema: "public", table: "group_messages", event: "*" },
        refresh,
      )
      .subscribe();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    refresh();
    return () => {
      subscription.unsubscribe();
      void supabase.removeChannel(channel);
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [refetch]);
  const markAsRead = useCallback(
    async (productId: string) => {
      try {
        const res = await fetch(`/api/groups/${productId}/read`, {
          method: "POST",
        });
        if (res.ok) await refetch();
      } catch {}
    },
    [refetch],
  );
  const value = useMemo(
    () => ({ ...data, loading, refetch, markAsRead }),
    [data, loading, refetch, markAsRead],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
