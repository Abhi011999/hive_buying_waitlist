"use client";
import { useState } from "react";

export function AccountAvatar({
  name,
  url,
  small = false,
}: {
  name: string;
  url?: string | null;
  small?: boolean;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0])
      .join("")
      .toUpperCase() || "?";
  const safeUrl = url?.startsWith("https://") ? url : null;
  return (
    <span
      aria-hidden="true"
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-accent/65 font-semibold text-honey-ink shadow-inset ${small ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm"}`}>
      {initials}
      {safeUrl && failedUrl !== safeUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- User avatars come from external identity providers.
        <img
          src={safeUrl}
          alt=""
          width={small ? 32 : 40}
          height={small ? 32 : 40}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(safeUrl)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </span>
  );
}
