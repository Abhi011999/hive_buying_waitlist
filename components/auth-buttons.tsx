"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { useGroupUpdateCount } from "@/hooks/use-notifications";
import { Bell } from "lucide-react";
import { isAdminEmail } from "@/lib/admin";
import type { User } from "@supabase/supabase-js";

function getInitials(user: User): string {
  const name =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email ||
    user.phone ||
    "?";
  return name
    .split(" ")
    .map((w: string) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function getDisplayName(user: User): string {
  return (
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email ||
    user.phone ||
    "User"
  );
}

function getFirstName(user: User): string {
  const full =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email?.split("@")[0] ||
    user.phone ||
    "User";
  return full.split(" ")[0];
}

function getAvatarUrl(user: User): string | null {
  return user.user_metadata?.avatar_url || user.user_metadata?.picture || null;
}

export function AuthButtons() {
  const updates = useGroupUpdateCount();
  const supabaseRef = useRef(createClient());
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = supabaseRef.current;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return <div className="h-9 w-9 animate-pulse rounded-full bg-muted" />;
  }

  if (user) {
    const avatarUrl = getAvatarUrl(user);
    const initials = getInitials(user);
    const displayName = getDisplayName(user);
    const firstName = getFirstName(user);

    return (
      <div className="flex items-center gap-2">
        {isAdminEmail(user.email) && (
          <Link
            href="/admin"
            className="neo-control hidden rounded-full px-3 py-2 text-xs font-semibold text-foreground sm:block">
            Admin
          </Link>
        )}
        <Link
          href="/notifications"
          aria-label="Notifications"
          className="neo-control relative rounded-full p-2.5 text-foreground">
          <Bell size={17} />
          {updates > 0 && (
            <span className="absolute -right-1 -top-1 rounded-full bg-amber-300 px-1.5 text-[10px] font-bold text-black">
              {updates}
            </span>
          )}
        </Link>
        <Link
          href="/profile"
          aria-label={`Profile for ${displayName}`}
          className="neo-control flex items-center gap-2 rounded-full p-1 sm:pl-3">
          <span className="hidden max-w-[110px] truncate text-xs font-semibold text-foreground sm:block sm:text-sm">
            {firstName}
          </span>
          <div className="relative h-7 w-7 overflow-hidden rounded-full">
            {avatarUrl ? (
              <Image
                src={avatarUrl}
                alt={displayName}
                width={28}
                height={28}
                className="h-full w-full rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="flex h-full w-full items-center justify-center bg-accent text-[10px] font-semibold text-honey-ink">
                {initials}
              </span>
            )}
          </div>
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Link
        href="/login"
        className="neo-control flex items-center justify-center rounded-full px-3 py-2 text-xs font-semibold text-foreground sm:px-4 sm:text-sm">
        Log in
      </Link>
      <Link
        href="/signup"
        className="neo-gold flex items-center justify-center rounded-full px-3 py-2 text-xs font-semibold sm:px-4 sm:text-sm">
        Sign up
      </Link>
    </div>
  );
}
