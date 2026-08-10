import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="Fechar"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-ink/80 backdrop-blur-sm"
      />
      <dialog
        open
        aria-modal="true"
        aria-label={title}
        className={cn(
          "rise relative z-10 m-0 flex max-w-none p-0 max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line-2 bg-surface shadow-2xl sm:max-w-lg sm:rounded-2xl",
          className,
        )}
      >
        <div className="flex items-start gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-display truncate text-base font-extrabold text-cream">{title}</h2>
            {subtitle ? <p className="mt-0.5 truncate text-xs text-mute">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="ml-auto grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-mute transition hover:bg-surface-2 hover:text-cream"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer ? (
          <div className="flex items-center gap-2 border-t border-line bg-surface-2/40 px-5 py-3.5">
            {footer}
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
