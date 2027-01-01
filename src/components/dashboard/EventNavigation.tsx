import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Check, LayoutGrid, type LucideIcon } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useBackGuard } from "@/lib/back-guard";
import { railOffset } from "@/lib/event-sections";
import "./event-studio.css";

interface Section<T extends string> {
  id: T;
  labelKey: string;
  icon: LucideIcon;
}

export function EventHeading({ name, context, onBack }: { name: string; context?: ReactNode; onBack: () => void }) {
  const { t } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  const [clipped, setClipped] = useState(false);
  const [expanded, setExpanded] = useState(false);
  useLayoutEffect(() => {
    const node = heading.current;
    if (!node || expanded) return;
    const measure = () => {
      const text = node.querySelector("button") ?? node;
      setClipped(text.scrollWidth > text.clientWidth + 1);
    };
    const resize = new ResizeObserver(measure);
    resize.observe(node);
    measure();
    return () => resize.disconnect();
  }, [name, expanded]);

  return <div className="event-topbar flex min-w-0 items-center gap-[12px] py-[8px]">
    <button type="button" className="grid size-12 shrink-0 place-items-center rounded-2xl border border-border bg-card"
      aria-label={t("common.back")} onClick={onBack}><ArrowLeft aria-hidden size={21} className="rtl:rotate-180" /></button>
    <div className="min-w-0 flex-1">
      <h1 ref={heading} className={`text-xl font-semibold leading-tight tracking-tight ${expanded ? "max-h-[22dvh] overflow-y-auto" : "truncate"}`}>
        {clipped ? <button type="button" className="block min-h-12 w-full overflow-hidden text-start [text-overflow:inherit]"
          aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{name}</button> : name}
      </h1>
      {context && <div className="mt-1 text-sm leading-tight text-muted-foreground">{context}</div>}
    </div>
  </div>;
}

export function EventNavigation<T extends string>({ tabs, active, onChange }: {
  tabs: readonly Section<T>[]; active: T; onChange: (id: T) => void;
}) {
  const { t, i18n } = useTranslation();
  const nav = useRef<HTMLElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const open = !!location.state?.eventAreas;
  const setOpen = (next: boolean) => {
    if (open === next) return;
    if (!next) navigate(-1);
    else navigate(location.pathname + location.search + location.hash, {
      // Borrow the underlying visit key so opening/closing the sheet does
      // not look like a second visit to an agenda deep link.
      state: { ...location.state, eventAreas: location.key }, preventScrollReset: true,
    });
  };
  useBackGuard(() => { setOpen(false); return true; }, open);

  // Compare the required content with the *full* available width. Measuring
  // only the space remaining beside the trigger would keep it there forever.
  const signature = tabs.map(tab => tab.id).join("|");
  useLayoutEffect(() => {
    const frame = nav.current;
    const strip = rail.current;
    if (!frame || !strip) return;
    const measure = () => {
      const current = strip.querySelector<HTMLElement>('[aria-current="page"]');
      const required = Array.from(strip.children).reduce((w, el) => w + el.getBoundingClientRect().width, 0)
        + Math.max(0, strip.children.length - 1) * parseFloat(getComputedStyle(strip).columnGap);
      setOverflow(required > frame.clientWidth + 0.5);
      if (current) strip.scrollLeft += railOffset(strip.getBoundingClientRect(), current.getBoundingClientRect());
    };
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(strip);
    for (const item of strip.children) observer.observe(item);
    measure();
    return () => observer.disconnect();
  }, [signature, active, i18n.language, overflow]);

  return <nav ref={nav} className="event-nav" aria-label={t("eventStudio.areas")}>
    <div className="event-rail" ref={rail}>
      {tabs.map(({ id, labelKey, icon: Icon }) => (
        <button key={id} type="button" className="event-area" data-tab={id}
          aria-current={id === active ? "page" : undefined} onClick={() => onChange(id)}>
          <Icon aria-hidden size={17} />{t(labelKey)}
        </button>
      ))}
    </div>
    {(overflow || open) && <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className="event-area bg-muted"><LayoutGrid size={18} aria-hidden />{t("eventStudio.areas")}</SheetTrigger>
      <SheetContent side="bottom" aria-describedby={undefined}
        className="event-sheet mx-auto max-w-xl rounded-t-[28px] bg-background px-5">
        <SheetTitle className="pe-12 text-start text-xl">{t("eventStudio.areas")}</SheetTitle>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {tabs.map(({id, icon: Icon, labelKey}) => (
            <button type="button" key={id} aria-current={active === id ? "page" : undefined}
              className="event-area !justify-start !rounded-2xl text-start" onClick={() => { onChange(id); setOpen(false); }}>
              <Icon size={20} aria-hidden />{t(labelKey)}{active === id && <Check size={20} className="ms-auto" aria-hidden />}
            </button>
          ))}
        </div>
      </SheetContent>
    </Sheet>}
  </nav>;
}
