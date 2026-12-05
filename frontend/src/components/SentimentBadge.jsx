const styles = {
  POSITIVE: {
    wrapper:
      "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30",
    dot: "bg-emerald-500 dark:bg-emerald-400",
  },
  NEGATIVE: {
    wrapper:
      "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30",
    dot: "bg-rose-500 dark:bg-rose-400",
  },
};

const fallback = {
  wrapper:
    "bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
  dot: "bg-slate-400 dark:bg-slate-500",
};

export default function SentimentBadge({ sentiment, className = "" }) {
  const style = styles[sentiment] || fallback;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${style.wrapper} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {sentiment || "UNKNOWN"}
    </span>
  );
}
