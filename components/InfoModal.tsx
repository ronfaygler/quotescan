"use client";

import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from "react";

export interface InfoModalHandle {
  open: () => void;
}

const InfoModal = forwardRef<
  InfoModalHandle,
  {
    label: string;
    title: string;
    widthClassName?: string;
    children: ReactNode;
  }
>(function InfoModal({ label, title, widthClassName = "max-w-sm", children }, ref) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useImperativeHandle(ref, () => ({ open: () => setOpen(true) }));

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    function closeOnEscape(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex h-5 w-5 items-center justify-center rounded-full border border-zinc-300 text-xs font-semibold text-zinc-500 hover:border-indigo-400 hover:text-indigo-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
      >
        i
      </button>
      {open && (
        <div
          data-testid="info-modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && close()}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className={`max-h-full w-full ${widthClassName} overflow-y-auto rounded-xl bg-white p-5 shadow-xl`}
          >
            <div className="mb-3 flex items-start justify-between gap-4">
              <h2 id={titleId} className="text-base font-semibold text-zinc-900">
                {title}
              </h2>
              <button
                ref={closeRef}
                type="button"
                aria-label="Close"
                onClick={close}
                className="-mr-1 -mt-1 rounded-md px-2 text-xl leading-none text-zinc-400 hover:text-zinc-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
              >
                ×
              </button>
            </div>
            <div className="text-sm text-zinc-600">{children}</div>
          </div>
        </div>
      )}
    </>
  );
});

export default InfoModal;
