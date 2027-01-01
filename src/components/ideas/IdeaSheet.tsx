import { useRef, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import { useBackGuard } from "@/lib/back-guard";

interface IdeaSheetProps {
  onClose: () => void;
  action?: ReactNode;
  status?: ReactNode;
  children: ReactNode;
}

export function IdeaSheet({ onClose, action, status, children }: IdeaSheetProps) {
  const { t } = useTranslation();
  const origin = useRef<HTMLElement | null>(null);
  useBackGuard(() => { onClose(); return true; }, true);

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[49] bg-black/60 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-150" />
        <Dialog.Content
          onOpenAutoFocus={() => { origin.current = document.activeElement as HTMLElement | null; }}
          onCloseAutoFocus={event => {
            if (origin.current?.isConnected) {
              event.preventDefault();
              origin.current.focus({ preventScroll: true });
            }
          }}
          className="idea-sheet fixed inset-x-0 bottom-0 z-50 mx-auto flex max-w-3xl flex-col overflow-hidden rounded-t-[28px] border border-border bg-background text-start text-foreground [overflow-wrap:anywhere] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-200 sm:bottom-4 sm:rounded-[28px] [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-ring"
          style={{
            top: "max(1rem,env(safe-area-inset-top),var(--safe-area-inset-top,0px))",
            left: "env(safe-area-inset-left)",
            right: "env(safe-area-inset-right)",
          }}
        >
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-4 py-2 sm:px-6">
            <Dialog.Close
              aria-label={t("common.close")}
              className="grid size-12 shrink-0 place-items-center rounded-full bg-muted text-foreground active:bg-secondary"
            >
              <X aria-hidden className="size-6" strokeWidth={1.75} />
            </Dialog.Close>
            {action}
          </header>
          <div className="native-scroll min-h-0 flex-1">{children}</div>
          {status}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
