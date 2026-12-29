"use client";
import {
  useEffect,
  useRef,
  useCallback,
  createContext,
  useContext,
  useState,
} from "react";
import { createClient } from "@/lib/supabase/client";
import { GROUP_STATUSES, GroupStatus } from "@/lib/groups";
const UpdatesContext = createContext(0);
export const useGroupUpdateCount = () => useContext(UpdatesContext);
export function useNotifications() {
  const requestPermission = useCallback(
    async () =>
      typeof Notification !== "undefined" &&
      (await Notification.requestPermission()) === "granted",
    [],
  );
  const showNotification = useCallback(
    (title: string, options?: NotificationOptions) => {
      if (
        typeof Notification === "undefined" ||
        Notification.permission !== "granted"
      )
        return;
      try {
        const n = new Notification(title, { icon: "/favicon.svg", ...options });
        n.onclick = () => {
          window.focus();
          n.close();
          if (options?.data?.url) window.location.href = options.data.url;
        };
        setTimeout(() => n.close(), 5000);
      } catch {}
    },
    [],
  );
  return {
    requestPermission,
    showNotification,
    permission:
      typeof Notification === "undefined" ? "default" : Notification.permission,
  };
}
export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { showNotification } = useNotifications();
  const [unreadCount, setUnreadCount] = useState(0);
  const previous = useRef<Record<string, string>>({});
  const initialized = useRef(false);
  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let uid: string | undefined;
    async function sync() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active) return;
      if (!user) {
        setUnreadCount(0);
        uid = undefined;
        previous.current = {};
        initialized.current = false;
        return;
      }
      if (uid !== user.id) {
        uid = user.id;
        previous.current = {};
        initialized.current = false;
        void fetch("/api/session", { method: "POST" }).catch(() => {});
      }
      const { data } = await supabase.rpc("hive_notifications");
      if (!active || !Array.isArray(data)) return;
      setUnreadCount(data.filter((item) => item.unread).length);
      for (const item of data) {
        if (
          initialized.current &&
          item.unread &&
          previous.current[item.group_id] !== item.status &&
          !document.hasFocus()
        )
          showNotification(
            `${item.product}: ${GROUP_STATUSES[item.status as GroupStatus]}`,
            {
              data: { url: `/groups/${item.product_id}` },
              tag: `group-${item.group_id}`,
            },
          );
        previous.current[item.group_id] = item.status;
      }
      initialized.current = true;
    }
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => setTimeout(sync, 0));
    const channel = supabase
      .channel("hive-notifications")
      .on(
        "postgres_changes",
        { schema: "public", table: "group_messages", event: "INSERT" },
        async ({ new: message }) => {
          if (document.hasFocus() || !uid || message.user_id === uid) return;
          const { data: membership } = await supabase
            .from("group_members")
            .select("id")
            .eq("user_id", uid)
            .eq("group_id", message.group_id)
            .maybeSingle();
          if (membership)
            showNotification("New group message", {
              body: String(message.content).slice(0, 100),
              data: { url: `/groups/${message.product_id}` },
              tag: `chat-${message.group_id}`,
            });
        },
      )
      .subscribe();
    const timer = setInterval(sync, 30000);
    window.addEventListener("hive-group-updates", sync);
    window.addEventListener("focus", sync);
    void sync();
    return () => {
      active = false;
      window.removeEventListener("hive-group-updates", sync);
      window.removeEventListener("focus", sync);
      subscription.unsubscribe();
      clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [showNotification]);
  return (
    <UpdatesContext.Provider value={unreadCount}>
      {children}
    </UpdatesContext.Provider>
  );
}
