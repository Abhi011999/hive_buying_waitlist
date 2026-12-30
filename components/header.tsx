"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { usePathname } from "next/navigation";
import { AuthButtons } from "@/components/auth-buttons";
import { useUnreadMessages } from "@/hooks/use-unread-messages";

const navLinks = [
  { href: "/", label: "Home", exact: true },
  { href: "/explore", label: "Explore" },
  { href: "/groups", label: "Active Groups", showBadge: true },
  { href: "/support", label: "Support" },
];

export default function Header() {
  const pathname = usePathname();
  const { totalUnread } = useUnreadMessages();
  return (
    <header className="hive-header fixed inset-x-0 top-0 z-50 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-7 lg:px-10">
      <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-3">
        <Link href="/" aria-label="HiveBuying home" className="shrink-0">
          <img
            src="/hive-buying-black-logo.svg"
            alt="HiveBuying"
            className="h-9 w-auto max-w-[140px] object-contain sm:h-10 sm:max-w-[165px]"
          />
        </Link>
        <nav
          aria-label="Main navigation"
          className="neo-inset hidden items-center gap-1 rounded-full p-1 lg:flex">
          {navLinks.map((link) => {
            const active = link.exact
              ? pathname === link.href
              : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`relative isolate rounded-full px-4 py-2 text-sm font-semibold transition-colors ${active ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                {active && (
                  <motion.span
                    layoutId="desktop-navigation"
                    className="neo-control absolute inset-0 -z-10 rounded-full"
                    transition={{ type: "spring", stiffness: 450, damping: 38 }}
                  />
                )}
                {link.label}
                {link.showBadge && totalUnread > 0 && (
                  <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
                    {totalUnread > 99 ? "99+" : totalUnread}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="flex min-w-0 items-center justify-end gap-2">
          <AuthButtons />
        </div>
      </div>
    </header>
  );
}
