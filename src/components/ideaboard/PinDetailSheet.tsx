/**
 * PinDetailSheet — full-size view of a pin with its comment thread.
 * Loads comments on open (loadComments) and lets the user post new ones.
 */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Heart, Send, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useHaptics } from "@/hooks/useHaptics";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { BoardPin } from "@/hooks/useIdeaBoard";
import { CATEGORY_META } from "./categories";
import { IdeaCategoryIcon } from "./IdeaCategoryIcon";
import { LinkPreviewCard } from "./LinkPreviewCard";

interface PinComment {
  id: string;
  body: string;
  user_id: string;
  created_at: string;
}

interface PinDetailSheetProps {
  pin: BoardPin | null;
  onClose: () => void;
  onReact: (pinId: string) => void;
  loadComments: (pinId: string) => Promise<PinComment[]>;
  addComment: (pinId: string, body: string) => Promise<void>;
}

function initials(userId: string): string {
  return userId.slice(0, 2).toUpperCase();
}

export function PinDetailSheet({
  pin,
  onClose,
  onReact,
  loadComments,
  addComment,
}: PinDetailSheetProps) {
  const { t } = useTranslation();
  const haptics = useHaptics();
  const keyboardInset = useKeyboardInset();
  const [comments, setComments] = useState<PinComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const pinId = pin?.id ?? null;

  useEffect(() => {
    if (!pinId) return;
    let active = true;
    setLoading(true);
    setFailed(false);
    loadComments(pinId)
      .then((rows) => {
        if (active) setComments(rows);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pinId, loadComments, attempt]);

  const submit = async () => {
    if (!pinId || !draft.trim() || sending) return;
    setSending(true);
    try {
      await addComment(pinId, draft.trim());
      haptics.light();
      setDraft("");
      retry(n => n + 1);
    } catch {
      toast.error(t("ideaBoard.addError"));
    } finally {
      setSending(false);
    }
  };

  const cat = pin ? CATEGORY_META[pin.category] ?? CATEGORY_META.other : null;

  return (
    <Sheet open={!!pin} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="bottom"
        className="event-sheet rounded-t-3xl border-border bg-card text-card-foreground"
      >
        {pin && cat && (
          <>
            <SheetHeader className="pe-12 text-start">
              <SheetTitle className="flex items-center gap-2 text-foreground">
                <IdeaCategoryIcon category={cat.key} className="h-6 w-6" />
                {pin.title || t(`ideaBoard.categories.${pin.category}`, cat.label)}
              </SheetTitle>
            </SheetHeader>

            <div className="mt-3 flex flex-col gap-4 pb-6">
              {/* Media */}
              {pin.kind === "image" && pin.imageUrl && (
                <img
                  src={pin.imageUrl}
                  alt={pin.title ?? ""}
                  className="max-h-[45vh] w-full rounded-2xl object-contain"
                />
              )}
              {pin.kind === "note" && pin.note && (
                <p className="whitespace-pre-line rounded-2xl bg-muted px-4 py-4 text-sm leading-relaxed text-foreground/75">
                  {pin.note}
                </p>
              )}
              {pin.kind === "link" && pin.url && (
                <LinkPreviewCard url={pin.url} title={pin.title} variant="full" />
              )}
              {pin.kind === "embed" && pin.url && (
                <LinkPreviewCard url={pin.url} title={pin.title} variant="full" />
              )}

              {/* Reaction row */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-pressed={pin.myReaction}
                  aria-label={t("ideaBoard.react")}
                  onClick={() => {
                    haptics.light();
                    onReact(pin.id);
                  }}
                  className={cn(
                    "inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors",
                    pin.myReaction
                      ? "bg-rose-500/10 text-rose-800 dark:text-rose-300"
                      : "bg-muted text-foreground/75 hover:bg-muted",
                  )}
                >
                  <Heart className={cn("h-4 w-4", pin.myReaction && "fill-current")} />
                  {pin.reactionCount > 0 && (
                    <span className="tabular-nums">{pin.reactionCount}</span>
                  )}
                </button>
              </div>

              {/* Comments */}
              <div className="flex flex-col gap-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground/75">
                  {t("ideaBoard.comments", "Kommentare")}
                  {comments.length > 0 && ` · ${comments.length}`}
                </h3>

                {loading ? (
                  <div className="flex justify-center py-6">
                    <Loader2 className="h-5 w-5 motion-safe:animate-spin text-foreground/75" />
                  </div>
                ) : failed ? (
                  <div className="flex flex-wrap items-center justify-between gap-2" role="alert">
                    {t("ideaBoard.error")}
                    <button className="event-filter" onClick={() => retry(n => n + 1)}>{t("ideaBoard.retry")}</button>
                  </div>
                ) : comments.length === 0 ? (
                  <p className="py-4 text-center text-sm text-foreground/75">
                    {t("ideaBoard.noComments", "Noch keine Kommentare. Sag was Nettes!")}
                  </p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {comments.map((c) => (
                      <div key={c.id} className="flex items-start gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-foreground">
                          {initials(c.user_id)}
                        </span>
                        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm bg-muted px-3 py-2">
                          <p className="text-sm text-foreground/75">{c.body}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Comment composer — lifted above the on-screen keyboard */}
            <div
              className="sticky bottom-0 flex items-center gap-2 border-t border-border bg-card py-3"
              style={keyboardInset ? { bottom: keyboardInset } : undefined}
            >
              <Input
                value={draft}
                disabled={sending}
                aria-label={t("ideaBoard.commentPlaceholder")}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    submit();
                  }
                }}
                placeholder={t("ideaBoard.commentPlaceholder", "Kommentar schreiben…")}
                className="event-field"
              />
              <Button
                size="icon"
                aria-label={t("common.submit")}
                onClick={submit}
                disabled={!draft.trim() || sending}
                className="event-action shrink-0"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 motion-safe:animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
