import type { CSSProperties } from "react";

export function ProgressRing({
  value,
  target,
  className = "",
}: {
  value: number;
  target: number;
  className?: string;
}) {
  const percentage =
    target > 0
      ? Math.min(100, Math.max(0, Math.round((value / target) * 100)))
      : 0;
  return (
    <div
      role="progressbar"
      aria-label="Buying group progress"
      aria-valuemin={0}
      aria-valuemax={Math.max(1, target)}
      aria-valuenow={Math.min(value, Math.max(1, target))}
      aria-valuetext={`${value} of ${target} buyers`}
      className={`relative grid aspect-square shrink-0 place-items-center rounded-full p-[5px] shadow-soft ${className}`}
      style={
        {
          background: `conic-gradient(#efb32c 0%, #ffdc76 ${percentage}%, hsl(var(--muted)) ${percentage}% 100%)`,
        } as CSSProperties
      }>
      <div className="grid h-full w-full place-items-center rounded-full bg-card text-xs font-semibold tabular-nums text-honey-ink shadow-inset">
        {percentage}%
      </div>
    </div>
  );
}
