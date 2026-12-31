import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Participant } from "@/hooks/useEvent";
import { useBackGuard } from "@/lib/back-guard";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

// Shared by the team manager and the corresponding guest action.
// Parent screens decide whether team management is available.
export function ParticipantRemoval({ participant, onUpdate, showLabel }: {
  participant: Participant; onUpdate: () => void; showLabel?: boolean;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  useBackGuard(() => { if (!busy) setOpen(false); return true; }, open);
  if (participant.role === "organizer") return null;

  async function remove() {
    if (busy) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("participants").delete().eq("id", participant.id);
      if (error) throw error;
      setOpen(false);
      toast.success(t("eventStudio.removed", { name: participant.name }));
      onUpdate();
    } catch {
      toast.error(t("native.events.actionError"));
    } finally { setBusy(false); }
  }

  return <AlertDialog open={open} onOpenChange={value => !busy && setOpen(value)}>
    <AlertDialogTrigger asChild>
      <button type="button" className="inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-2xl text-red-800 dark:text-red-300"
        aria-label={t("eventStudio.remove", { name: participant.name })}>
        <Trash2 size={18} aria-hidden />{showLabel && t("common.delete")}
      </button>
    </AlertDialogTrigger>
    <AlertDialogContent className="max-h-[90dvh] overflow-y-auto [overflow-wrap:anywhere]">
      <AlertDialogHeader>
        <AlertDialogTitle>{t("eventStudio.remove", { name: participant.name })}</AlertDialogTitle>
        <AlertDialogDescription>{t("eventStudio.irreversible")}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={busy} className="min-h-12">{t("common.cancel")}</AlertDialogCancel>
        <AlertDialogAction className="min-h-12 bg-red-800 text-white hover:bg-red-900" disabled={busy}
          onClick={e => { e.preventDefault(); void remove(); }}>{t("common.delete")}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}
