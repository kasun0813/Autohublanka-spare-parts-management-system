import { X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";

export default function Modal({ open, title, subtitle, onClose, size = "md", children, footer }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    // the page behind the window does not scroll while it is open
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  const width = { sm: "max-w-md", md: "max-w-2xl", lg: "max-w-4xl" }[size];

  // rendered straight into <body>, so the window always covers the whole screen, whatever page it is opened from.
  // The window never grows taller than the screen: title and buttons stay fixed, only the middle scrolls.
  return createPortal(
    <div className="fixed inset-0 z-[100] flex animate-fade-in items-center justify-center bg-primary/50 p-3 backdrop-blur-sm sm:p-6">
      <div className={`card flex max-h-[calc(100dvh-1.5rem)] w-full animate-pop-in flex-col overflow-hidden sm:max-h-[calc(100dvh-3rem)] ${width} shadow-2xl`} role="dialog" aria-modal="true">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-ink" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5">{children}</div>
        {footer && <div className="flex shrink-0 justify-end gap-2 border-t border-line bg-surface/60 px-6 py-3">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}
