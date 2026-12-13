"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { CloseIcon } from "./icons";

/**
 * The diary's modal editor: a bottom sheet on phones, a centred dialog from `sm` up. Open while
 * `open` is true; Escape, a tap outside or the close button call `onClose`. A busy sheet (saving)
 * can't be dismissed.
 */
export function Sheet({
  open,
  onClose,
  title,
  aside,
  busy = false,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Next to the title, e.g. a picture. */
  aside?: ReactNode;
  busy?: boolean;
  children: ReactNode;
  /** Stays at the bottom while the content scrolls: the sheet's buttons. */
  footer?: ReactNode;
}) {
  const t = useTranslations("Diary.editor");
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      closedby={busy ? "none" : "any"}
      onCancel={(event) => busy && event.preventDefault()}
      onClose={onClose}
      className="panel-sheet backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
    >
      {open && (
        <div className="flex min-h-0 flex-col">
          <div className="sticky top-0 z-10 border-b border-line bg-paper/90 px-5 pt-2.5 pb-4 backdrop-blur-md sm:px-6 sm:pt-5">
            <div aria-hidden="true" className="mx-auto mb-3 h-1 w-10 rounded-full bg-line sm:hidden" />
            <div className="flex items-center gap-3">
              {aside}
              <h2 id={titleId} className="min-w-0 flex-1 font-display text-2xl leading-tight font-semibold tracking-[-0.03em] break-words">
                {title}
              </h2>
              <button
                type="button"
                onClick={() => ref.current?.close()}
                disabled={busy}
                className="focus-ring flex size-9 flex-none items-center justify-center rounded-full bg-field text-ink-2 transition-colors hover:text-ink disabled:opacity-60"
              >
                <CloseIcon className="size-4" />
                <span className="sr-only">{t("close")}</span>
              </button>
            </div>
          </div>
          <div className="px-5 py-5 sm:px-6">{children}</div>
          {footer && <div className="sticky bottom-0 border-t border-line bg-paper/90 px-5 py-3 backdrop-blur-md sm:px-6 sm:py-4">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
