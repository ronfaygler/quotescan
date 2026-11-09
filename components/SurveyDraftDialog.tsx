"use client";

import { useEffect, useId, useRef } from "react";

export default function SurveyDraftDialog({
  open,
  onResume,
  onStartOver,
}: {
  open: boolean;
  onResume: () => void;
  onStartOver: () => void;
}) {
  const resumeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    resumeRef.current?.focus();
  }, [open]);

  if (!open) return null;

  return (
    <div
      data-testid="survey-draft-dialog-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-full w-full max-w-sm overflow-y-auto rounded-xl bg-white p-5 shadow-xl"
      >
        <h2 id={titleId} className="text-base font-semibold text-zinc-900">
          Resume your saved quote?
        </h2>
        <p className="mt-2 text-sm text-zinc-600">
          We saved your progress from a previous visit. You can pick up where
          you left off, or start over with a blank form.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onStartOver}
            className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Start over
          </button>
          <button
            ref={resumeRef}
            type="button"
            onClick={onResume}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Resume
          </button>
        </div>
      </div>
    </div>
  );
}
