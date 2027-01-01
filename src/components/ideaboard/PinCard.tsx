/**
 * PinCard — a single moodboard pin. Renders by kind (image / link / note /
 * embed), shows a category chip, a ❤️ reaction button and a comment count.
 * The pin's author can delete it (trash → confirm).
 */
import { useState } from "react";
import { toast } from "sonner";
import { Heart, MessageCircle, Trash2, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { useHaptics } from "@/hooks/useHaptics";
import type { BoardPin } from "@/hooks/useIdeaBoard";
import { CATEGORY_META } from "./categories";
import { IdeaCategoryIcon } from "./IdeaCategoryIcon";
import { LinkPreviewCard } from "./LinkPreviewCard";

interface PinCardProps {
  pin: BoardPin;
  canDelete: boolean;
  onOpen: () => void;
  onReact: () => void;
  onDelete: () => Promise<void>;
}

export function PinCard({ pin, canDelete, onOpen, onReact, onDelete }: PinCardProps) {
  const { t } = useTranslation();
  const haptics = useHaptics();
  const [unavailable, setUnavailable] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const cat = CATEGORY_META[pin.category] ?? CATEGORY_META.other;
  const catLabel = t(`ideaBoard.categories.${pin.category}`, cat.label);

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirming) {
      setConfirming(true);
      window.setTimeout(() => setConfirming(false), 3000);
      return;
    }
    setDeleting(true);
    try {
      await onDelete();
      haptics.success();
    } catch {
      toast.error(t("eventStudio.expenses.deletePinError"));
    } finally {
      setDeleting(false);
      setConfirming(false);
    }
  };

  const handleReact = (e: React.MouseEvent) => {
    e.stopPropagation();
    haptics.light();
    onReact();
  };

  const link = (pin.kind === "link" || pin.kind === "embed") && pin.url;
  const image = pin.kind === "image" && !unavailable && pin.imageUrl;
  return (
    <article className="event-card mb-3 break-inside-avoid overflow-hidden">
      {link ? (
        <LinkPreviewCard url={link} title={pin.title} />
      ) : (
        <button type="button" className="block min-h-12 w-full rounded-2xl text-start" onClick={onOpen}>
          {image && <img src={image} alt={pin.title ? "" : catLabel} loading="lazy"
            onError={() => setUnavailable(true)} className="w-full object-cover" />}
          {(pin.title || !image) && <span className="block p-3 pb-1">
            <span className="block text-sm font-semibold leading-tight">{pin.title || catLabel}</span>
            {!image && pin.note && <span className="mt-1 block whitespace-pre-line text-sm leading-relaxed text-foreground/80">{pin.note}</span>}
          </span>}
        </button>
      )}

      <button type="button" className="flex min-h-12 w-full items-center gap-2 rounded-xl px-3 text-start text-xs text-foreground/75"
        onClick={onOpen} aria-label={[catLabel, pin.title].filter(Boolean).join(" · ")}>
        <IdeaCategoryIcon category={cat.key} className="size-4" />
        <span className="min-w-0">{catLabel}</span>
      </button>
      <div className="flex flex-wrap items-center justify-between border-t border-border">
        <button type="button" onClick={handleReact} aria-pressed={pin.myReaction}
          aria-label={t("ideaBoard.react")}
          className={cn("inline-flex min-h-12 min-w-12 flex-wrap items-center justify-center gap-1 rounded-xl text-xs font-semibold",
            pin.myReaction ? "text-rose-800 dark:text-rose-300" : "text-foreground/75 hover:bg-muted")}>
          <Heart aria-hidden className={cn("size-4", pin.myReaction && "fill-current")} />
          {pin.reactionCount > 0 && <span className="tabular-nums">{pin.reactionCount}</span>}
        </button>
        <button type="button" onClick={onOpen} aria-label={t("ideaBoard.comments")}
          className="inline-flex min-h-12 min-w-12 flex-wrap items-center justify-center gap-1 rounded-xl text-xs text-foreground/75 hover:bg-muted">
          <MessageCircle aria-hidden className="size-4" />
          {pin.commentCount > 0 && <span className="tabular-nums">{pin.commentCount}</span>}
        </button>
        {canDelete && <button type="button" onClick={handleDelete} disabled={deleting}
          aria-label={t(confirming ? "ideaBoard.confirmDelete" : "ideaBoard.delete")}
          className={cn("inline-flex min-h-12 min-w-12 items-center justify-center gap-1 rounded-xl px-2 text-xs",
            confirming ? "bg-rose-500/10 text-rose-800 dark:text-rose-300" : "text-foreground/75 hover:bg-muted")}>
          {deleting ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <Trash2 className="size-4" />}
          {confirming && !deleting && <span>{t("ideaBoard.confirmDelete")}</span>}
        </button>}
      </div>
    </article>
  );
}
