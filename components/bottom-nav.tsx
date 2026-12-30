"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { usePathname } from "next/navigation";
import { Home, Users, HeadphonesIcon, User, Compass } from "lucide-react";
import { useUnreadMessages } from "@/hooks/use-unread-messages";

const navItems = [
  { href: "/", label: "Home", icon: Home, exact: true },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/groups", label: "Groups", icon: Users, showBadge: true },
  { href: "/support", label: "Support", icon: HeadphonesIcon },
  { href: "/profile", label: "Profile", icon: User },
];

export function BottomNav() {
  const pathname = usePathname();
  const { totalUnread } = useUnreadMessages();

  if (pathname.startsWith("/admin")) return null;
  return (
    <nav aria-label="Mobile navigation" className="hive-header fixed bottom-0 left-0 right-0 z-50 border-t border-border lg:hidden">
      <div className="grid grid-cols-5 items-center px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
        {navItems.map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex flex-col items-center gap-1 min-w-0 rounded-xl px-1 py-1.5 transition-colors ${
                isActive
                  ? "font-semibold text-honey-ink"
                  : "text-muted-foreground"
              }`}>
              <div
                className="relative isolate grid h-9 w-12 place-items-center rounded-xl">
                {isActive && (
                  <motion.span
                    layoutId="mobile-navigation"
                    className="neo-gold absolute inset-0 -z-10 rounded-xl"
                    transition={{ type: "spring", stiffness: 450, damping: 38 }}
                  />
                )}
                <Icon
                  className={`h-5 w-5 ${isActive ? "fill-honey-ink/10" : ""}`}
                />
                {item.showBadge && totalUnread > 0 && (
                  <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                    {totalUnread > 99 ? "99+" : totalUnread}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-medium">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
