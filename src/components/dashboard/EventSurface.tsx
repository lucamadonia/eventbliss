import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Check, ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import "./event-studio.css";

interface SurfaceProps {
  title: ReactNode;
  label?: ReactNode;
  icon?: LucideIcon;
  context?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
  large?: boolean;
  cover?: ReactNode;
  className?: string;
}

export function EventSurface({ title, label, icon: Icon, context, action, children, large, className, cover }: SurfaceProps) {
  return (
    <section className={cn("event-surface", large && "event-surface-large", className)}>
      {cover}
      {label && <div className="event-label">{Icon && <Icon aria-hidden size={16} />}{label}</div>}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-[1_1_15rem]">
          <h2 className="event-title">{title}</h2>
          {context && <div className="mt-2 text-sm leading-relaxed text-white/80">{context}</div>}
        </div>
        {action && <div className="min-w-0 max-w-full max-sm:w-full">{action}</div>}
      </div>
      {children}
    </section>
  );
}

export function EventMetrics({ items }: { items: { label: string; value: ReactNode }[] }) {
  return <dl className="event-metrics">
    {items.map(({label, value}) => <div key={label}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>)}
  </dl>;
}

interface MetricLink {
  label: string;
  value: string;
  open?: () => void;
  pressed?: boolean;
}

export function EventMetricLinks({ items }: { items: MetricLink[] }) {
  return <div className="event-brief-metrics">
    {items.map(({ label, value, open, pressed }) => {
      const content = <>
        <span className="flex items-center gap-1 text-xl font-semibold tabular-nums">
          {value}{pressed ? <Check size={16} aria-hidden /> : open && <ChevronRight className="event-accent rtl:rotate-180" size={16} aria-hidden />}
        </span>
        <span className="text-xs text-white/85">{label}</span>
      </>;
      return open ? <button type="button" key={label} onClick={open} aria-pressed={pressed}>{content}</button>
        : <div key={label}>{content}</div>;
    })}
  </div>;
}

export const EventAction = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement>>(
  function EventAction({ type = "button", className, ...props }, ref) {
    return <button ref={ref} type={type} className={cn("event-action", className)} {...props} />;
  },
);
