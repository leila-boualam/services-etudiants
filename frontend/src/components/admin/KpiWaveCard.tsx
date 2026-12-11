import { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface KpiWaveCardProps {
  id: string;
  title: string;
  value: number | string;
  icon: ReactNode;
  cardClass: string;
  iconCircleClass: string;
  arrowCircleClass?: string;
  showArrow?: boolean;
  waveFrom: string;
  waveTo: string;
  onClick?: () => void;
}

/**
 * Rounded KPI summary card with circular icon, optional right arrow,
 * and curved gradient wave accent along the bottom edge.
 */
export function KpiWaveCard({
  id,
  title,
  value,
  icon,
  cardClass,
  iconCircleClass,
  arrowCircleClass,
  showArrow,
  waveFrom,
  waveTo,
  onClick,
}: KpiWaveCardProps) {
  const gradientId = `kpi-wave-${id}`;
  const shouldShowArrow = showArrow ?? Boolean(onClick);
  const content = (
    <>
      <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", iconCircleClass)}>
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold leading-tight text-slate-600 dark:text-muted-foreground">
          {title}
        </p>
        <p className="mt-1 text-3xl font-bold leading-none tracking-tight text-slate-900 dark:text-foreground tabular-nums">
          {value}
        </p>
      </div>

      {shouldShowArrow && (
        <div
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
            onClick && "transition-transform duration-200 group-hover:translate-x-0.5",
            arrowCircleClass
          )}
        >
          <ArrowRight className="h-3.5 w-3.5" />
        </div>
      )}

      <svg
        viewBox="0 0 400 14"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[10px] w-full"
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={waveFrom} />
            <stop offset="100%" stopColor={waveTo} stopOpacity="0.65" />
          </linearGradient>
        </defs>
        <path d="M0,14 L0,6 Q95,1 205,8 T400,6 L400,14 Z" fill={`url(#${gradientId})`} />
      </svg>
    </>
  );

  const baseClass = cn(
    "relative flex items-center justify-between gap-2.5 overflow-hidden rounded-2xl border px-4 py-4 pb-5 text-left shadow-[0_8px_24px_-6px_rgba(15,41,74,0.08)]",
    onClick &&
      "group transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-6px_rgba(15,41,74,0.14)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
    cardClass
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={baseClass}>
        {content}
      </button>
    );
  }

  return <div className={baseClass}>{content}</div>;
}
