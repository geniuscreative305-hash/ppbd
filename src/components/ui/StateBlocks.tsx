import React from "react";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-zinc-300 bg-white px-6 py-10 text-center">
      <p className="text-base font-semibold text-[#18181B]">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-[#52525B]">
        {description}
      </p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "Data gagal dimuat",
  description,
  onRetry,
}: {
  title?: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 px-5 py-6 text-center"
    >
      <p className="text-base font-semibold text-red-900">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-red-800">{description}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-red-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-800 active:bg-red-900"
        >
          Coba Lagi
        </button>
      ) : null}
    </div>
  );
}

