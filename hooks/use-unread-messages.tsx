"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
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
  const version = useRef(0);
  const refetch = useCallback(async () => {
    const current = ++version.current;
    try {
      const { data, error } = await createClient().rpc("hive_unread");
      if (!error && current === version.current) {
        const unreadCounts: Record<string, number> = data || {};
        setData({
          unreadCounts,
          totalUnread: Object.values(unreadCounts).reduce(
            (sum, n) => sum + Number(n),
            0,
          ),
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const supabase = createClient();
    let userId: string | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      if (userId && !document.hidden) timer = setTimeout(refetch, 150);
    };
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (userId === session?.user.id) {
        if (!userId) setLoading(false);
        return;
      }
      userId = session?.user.id;
      version.current++;
      clearTimeout(timer);
      setData({ unreadCounts: {}, totalUnread: 0 });
      if (userId) refresh();
      else setLoading(false);
    });
    const interval = setInterval(refresh, 90000);
    window.addEventListener("focus", refresh);
    window.addEventListener("hive-message", refresh);
    return () => {
      subscription.unsubscribe();
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("hive-message", refresh);
    };
  }, [refetch]);
  const markAsRead = useCallback(async (productId: string) => {
    const { error } = await createClient().rpc("hive_mark_read", {
      pid: productId,
      mark_status: false,
    });
    if (error) return;
    version.current++;
    setData((current) => {
      const count = current.unreadCounts[productId];
      if (!count) return current;
      return {
        unreadCounts: { ...current.unreadCounts, [productId]: 0 },
        totalUnread: Math.max(0, current.totalUnread - count),
      };
    });
  }, []);
  const value = useMemo(
    () => ({ ...data, loading, refetch, markAsRead }),
    [data, loading, refetch, markAsRead],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
