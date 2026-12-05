import { AlertIcon, RefreshIcon } from "./icons";

export default function ErrorState({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-6 dark:border-rose-500/30 dark:bg-rose-500/10 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-rose-600 ring-1 ring-rose-200 dark:bg-slate-900 dark:text-rose-300 dark:ring-rose-500/30">
          <AlertIcon className="h-5 w-5" />
        </span>
        <div>
          <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">
            Something went wrong
          </p>
          <p className="mt-1 text-sm text-rose-700 dark:text-rose-300">
            {message}
          </p>
        </div>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-3.5 py-2 text-sm font-semibold text-rose-700 ring-1 ring-rose-200 transition-colors hover:bg-rose-100 dark:bg-slate-900 dark:text-rose-200 dark:ring-rose-500/30 dark:hover:bg-rose-500/10"
        >
          <RefreshIcon className="h-4 w-4" />
          Try again
        </button>
      ) : null}
    </div>
  );
}
