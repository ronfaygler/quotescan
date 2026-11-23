"use client";

import { useEffect, useId, useRef } from "react";

export default function LeaveFormDialog({
  open,
  onStay,
  onLeave,
}: {
  open: boolean;
  onStay: () => void;
  onLeave: () => void;
}) {
  const stayRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    stayRef.current?.focus();
  }, [open]);

  if (!open) return null;

  return (
    <div
      data-testid="leave-form-dialog-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-full w-full max-w-sm overflow-y-auto rounded-xl bg-white p-5 shadow-xl"
      >
        <h2 id={titleId} className="text-base font-semibold text-zinc-900">
          Leave this form?
        </h2>
        <p className="mt-2 text-sm text-zinc-600">
          Your progress is saved, but you&apos;ll need to come back to finish your quote.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onLeave}
            className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Leave
          </button>
          <button
            ref={stayRef}
            type="button"
            onClick={onStay}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Stay
          </button>
        </div>
      </div>
    </div>
  );
}
