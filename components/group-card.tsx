"use client";
import { productImage } from "@/lib/product-image";

import Link from "next/link";
import { Users, ChevronRight, Tag } from "lucide-react";
import { useUnreadMessages } from "@/hooks/use-unread-messages";
import { GROUP_STATUSES, TIMELINES, GroupDetail } from "@/lib/groups";
import { memo } from "react";

type GroupCardProps = {
  membership: {
    id: string;
    product_id: string;
    products: {
      id: string;
      name: string;
      brand: string | null;
      image_url: string | null;
      discount_label: string | null;
    };
  };
  memberCount: number;
  group: GroupDetail;
  lastMessage?: { content: string; created_at: string };
};

function GroupCardComponent({ membership, memberCount, lastMessage, group }: GroupCardProps) {
  const { unreadCounts } = useUnreadMessages();
  const product = membership.products;
  const unreadCount = unreadCounts[product.id] || 0;

  return (
    <Link
      href={`/groups/${product.id}`}
      className="relative flex items-center gap-4 rounded-[1.5rem] neo-surface p-4 sm:p-5 transition hover:border-accent hover:shadow-md"
    >
      {/* Unread badge - positioned outside overflow container */}
      {unreadCount > 0 && (
        <span className="absolute -right-1 -top-1 z-10 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white shadow-sm">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}

      {/* Product image */}
      <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl bg-accent/20">
        {product.image_url ? (
          <img
            loading="lazy" decoding="async" src={productImage(product.image_url)}
            alt={product.name}
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xl font-bold text-muted-foreground">
            {product.brand?.charAt(0) || "?"}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <h3 className="break-words text-sm font-bold text-foreground sm:text-base">
          {product.name}
        </h3>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Users className="h-3 w-3" />
            {memberCount} members
          </span>
          {product.discount_label && (
            <span className="flex items-center gap-1 text-xs text-honey-ink">
              <Tag className="h-3 w-3" />
              {product.discount_label}
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-honey-ink">{TIMELINES[group.buying_timeline]} · {GROUP_STATUSES[group.status]}{group.member_city ? ` · ${group.member_city}` : ""}</p>
        {lastMessage && (
          <p className={`mt-1 truncate text-xs ${unreadCount > 0 ? "font-medium text-foreground/85" : "text-muted-foreground"}`}>
            {lastMessage.content}
          </p>
        )}
      </div>

      <ChevronRight className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
    </Link>
  );
}

// Export memoized version to prevent unnecessary re-renders
export const GroupCard = memo(GroupCardComponent);
