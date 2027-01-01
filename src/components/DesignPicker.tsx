import { useId, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { useTranslation } from "react-i18next";
import { Check, Monitor, X } from "lucide-react";
import { useBackGuard } from "@/lib/back-guard";
import { appDesigns, currentDesign, type DesignId } from "@/lib/app-designs";
import { useHaptics } from "@/hooks/useHaptics";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import "./design-picker.css";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** One landscape, shown in the colours of each palette. */
function DesignArt({ design }: { design: DesignId }) {
  const gradient = useId();
  return <svg viewBox="0 0 160 80" aria-hidden="true" focusable="false" className="design-art">
    <defs>
      <linearGradient id={gradient} x1="0" x2="1" y1="0" y2="1">
        <stop stopColor="var(--art-b)" />
        <stop offset="1" stopColor="var(--art-a)" />
      </linearGradient>
    </defs>
    {design === "system" ? <>
      <path d="M0 0H160V80H0Z" fill="#242036" />
      <path d="M0 0H111L48 80H0Z" fill="#e7dfff" />
      <circle cx="80" cy="40" r="20" fill="#9163ed" />
    </> : <>
      <circle cx="100" cy="34" r="30" fill="none" stroke="var(--art-a)" opacity=".32" />
      <circle cx="100" cy="34" r="23" fill="var(--art-b)" />
      {currentDesign(design).dark && <>
        <circle cx="110" cy="27" r="21" fill="var(--art-bg)" />
        <path d="M41 8l2 7 7 2-7 2-2 7-2-7-7-2 7-2zm90 12 1 4 4 1-4 1-1 4-1-4-4-1 4-1z" fill="var(--art-b)" />
      </>}
      <path d="M0 54Q26 19 74 40T160 34V80H0Z" fill={`url(#${gradient})`} />
      <path d="M0 47C67 93 98 18 160 47V80H0Z" fill="var(--art-a)" />
      <path d="M0 76Q50 40 95 64T160 54V80H0Z" fill="var(--art-bg)" opacity=".54" />
    </>}
  </svg>;
}

export function DesignPicker({ open, onOpenChange }: Props) {
  const { theme, setTheme, systemTheme } = useTheme();
  const { t } = useTranslation();
  const haptics = useHaptics();
  const group = useId();
  const invoker = useRef<HTMLElement | null>(null);
  const [draft, setDraft] = useState<DesignId>();
  const selected = currentDesign(draft ?? theme);
  const preview = selected.id === "system" ? currentDesign(systemTheme ?? "light") : selected;
  const close = () => {
    setDraft(undefined);
    onOpenChange(false);
  };
  useBackGuard(() => { close(); return true; }, open);

  return <Sheet open={open} onOpenChange={next => next ? onOpenChange(true) : close()}>
    <SheetContent side="bottom" className="design-picker" overlayClassName="design-shade" data-testid="design-picker"
      onOpenAutoFocus={e => {
        invoker.current = document.activeElement as HTMLElement | null;
        const checked = (e.currentTarget as HTMLElement)?.querySelector<HTMLInputElement>("input:checked");
        if (checked) {
          e.preventDefault();
          checked.focus({ preventScroll: true });
        }
      }}
      onCloseAutoFocus={e => {
        if (invoker.current?.isConnected) {
          e.preventDefault();
          invoker.current.focus({ preventScroll: true });
        }
      }}>
      <div className="design-picker-head">
        <SheetTitle>{t("appDesign.title")}</SheetTitle>
        <SheetClose aria-label={t("common.close")}><X aria-hidden size={21} /></SheetClose>
      </div>
      <div className="design-picker-body native-scroll">
        <SheetDescription>{t("appDesign.hint")}</SheetDescription>
        <div className="design-preview" data-design={preview.id} aria-hidden="true">
          <div>
            <small>EventBliss</small>
            <strong>{t(selected.label)}</strong>
            <span><i /><i /><i /></span>
          </div>
          <DesignArt design={preview.id} />
        </div>
        <fieldset>
          <legend className="sr-only">{t("theme.title")}</legend>
          <div className="design-grid">
            {appDesigns.map(d => <label key={d.id} data-design={d.id} data-selected={d.id === selected.id}>
              <input type="radio" name={group} value={d.id} checked={selected.id === d.id}
                onChange={() => { haptics.select(); setDraft(d.id); }} />
              <DesignArt design={d.id} />
              <span>{d.id === "system" && <Monitor size={14} aria-hidden />}{t(d.label)}</span>
              {d.id === selected.id && <b aria-hidden><Check size={15} strokeWidth={3} /></b>}
            </label>)}
          </div>
        </fieldset>
      </div>
      <div className="design-picker-foot" data-design={preview.id}>
        <button type="button" data-testid="apply-design" onClick={() => {
          if (selected.id !== theme) setTheme(selected.id);
          close();
        }}>{t("appDesign.apply")}</button>
      </div>
    </SheetContent>
  </Sheet>;
}
