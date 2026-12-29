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
      if (!active || !uid) return;
      const current = uid;
      const { data } = await supabase.rpc("hive_notifications");
      if (!active || uid !== current || !Array.isArray(data)) return;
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
    let channel: ReturnType<typeof supabase.channel> | undefined;
    let scheduled: ReturnType<typeof setTimeout>;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (uid === session?.user.id) return;
      uid = session?.user.id;
      previous.current = {};
      initialized.current = false;
      setUnreadCount(0);
      clearTimeout(scheduled);
      if (channel) void supabase.removeChannel(channel);
      if (!uid) return;
      scheduled = setTimeout(() => {
        void fetch("/api/session", { method: "POST" }).catch(() => {});
        void sync();
        channel = supabase
          .channel("hive-notifications")
          .on(
            "postgres_changes",
            { schema: "public", table: "group_messages", event: "INSERT" },
            ({ new: message }) => {
              if (!uid || message.user_id === uid) return;
              window.dispatchEvent(new Event("hive-message"));
              // The Realtime subscription is already scoped by the membership RLS policy.
              if (!document.hasFocus())
                showNotification("New group message", {
                  body: String(message.content).slice(0, 100),
                  data: { url: `/groups/${message.product_id}` },
                  tag: `chat-${message.group_id}`,
                });
            },
          )
          .subscribe();
      }, 0);
    });
    const timer = setInterval(sync, 60000);
    window.addEventListener("hive-group-updates", sync);
    window.addEventListener("focus", sync);
    return () => {
      active = false;
      window.removeEventListener("hive-group-updates", sync);
      window.removeEventListener("focus", sync);
      subscription.unsubscribe();
      clearInterval(timer);
      clearTimeout(scheduled);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [showNotification]);
  return (
    <UpdatesContext.Provider value={unreadCount}>
      {children}
    </UpdatesContext.Provider>
  );
}
