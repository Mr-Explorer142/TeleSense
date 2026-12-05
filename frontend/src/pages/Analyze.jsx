import { useMemo, useState } from "react";

import SentimentBadge from "../components/SentimentBadge";
import { AlertIcon, ChatIcon, SparkIcon } from "../components/icons";
import { formatCategory, formatPercent, formatScore } from "../constants";
import { analyzeFeedback, getErrorMessage } from "../services/api";

const MIN_LENGTH = 5;
const MAX_LENGTH = 2000;

const EXAMPLES = [
  "The mobile signal keeps dropping at home and calls fail constantly.",
  "My internet speed is much slower than the plan I pay for.",
  "The customer service team resolved my issue quickly and politely.",
];

function ConfidenceBar({ value, tone }) {
  const width = Math.max(0, Math.min(100, Number(value) * 100));
  const color = tone === "rose" ? "bg-rose-500" : "bg-emerald-500";

  return (
    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
      <div
        className={`h-full rounded-full ${color}`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

export default function Analyze() {
  const [text, setText] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const trimmed = text.trim();
  const length = text.length;

  const validationError = useMemo(() => {
    if (length === 0) {
      return "";
    }
    if (trimmed.length < MIN_LENGTH) {
      return `Enter at least ${MIN_LENGTH} characters.`;
    }
    if (length > MAX_LENGTH) {
      return `Keep the feedback under ${MAX_LENGTH} characters.`;
    }
    return "";
  }, [length, trimmed.length]);

  const canSubmit =
    !loading && trimmed.length >= MIN_LENGTH && length <= MAX_LENGTH;

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!canSubmit) {
      setError(validationError || "Enter some feedback before analyzing.");
      return;
    }

    setLoading(true);
    try {
      const data = await analyzeFeedback(trimmed);
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setText("");
    setResult(null);
    setError("");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
          Analyze feedback
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Submit a single piece of customer feedback to detect its sentiment and
          complaint category.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:col-span-3"
        >
          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor="feedback-text"
              className="text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Customer feedback
            </label>
            <span
              className={`text-xs font-medium ${
                length > MAX_LENGTH
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              {length} / {MAX_LENGTH}
            </span>
          </div>

          <textarea
            id="feedback-text"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setError("");
            }}
            rows={8}
            placeholder="Paste a customer complaint or review, for example: My internet keeps disconnecting during video calls."
            className="mt-2 w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20"
          />

          {validationError ? (
            <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">
              {validationError}
            </p>
          ) : (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Between {MIN_LENGTH} and {MAX_LENGTH} characters. English text
              works best.
            </p>
          )}

          <div className="mt-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Try an example
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => {
                    setText(example);
                    setError("");
                  }}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-600 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300"
                >
                  {example.length > 48 ? `${example.slice(0, 48)}…` : example}
                </button>
              ))}
            </div>
          </div>

          {error ? (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
            >
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Analyzing…
                </>
              ) : (
                <>
                  <SparkIcon className="h-4 w-4" />
                  Analyze feedback
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={loading || (!text && !result)}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Clear
            </button>
          </div>
        </form>

        <div className="lg:col-span-2">
          {result ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Analysis result
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Saved as feedback record #{result.id}.
              </p>

              <div className="mt-5 space-y-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Sentiment
                  </p>
                  <div className="mt-2 flex items-center gap-3">
                    <SentimentBadge sentiment={result.sentiment} />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      {formatPercent(result.sentiment_score * 100)} confidence
                    </span>
                  </div>
                  <ConfidenceBar
                    value={result.sentiment_score}
                    tone={result.sentiment === "NEGATIVE" ? "rose" : "emerald"}
                  />
                </div>

                <div className="border-t border-slate-100 pt-5 dark:border-slate-800">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Category
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-sm font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30">
                      {formatCategory(result.category)}
                    </span>
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      {formatScore(result.category_score)}
                    </span>
                  </div>
                  <ConfidenceBar value={result.category_score} tone="emerald" />
                </div>
              </div>

              <div className="mt-6 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                “{result.text}”
              </div>
            </section>
          ) : (
            <section className="flex h-full flex-col justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center dark:border-slate-700 dark:bg-slate-900">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
                <ChatIcon className="h-6 w-6" />
              </span>
              <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
                Results appear here
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Send feedback to see its sentiment, category, and model
                confidence. The record is stored automatically.
              </p>
              <ul className="mx-auto mt-4 space-y-1 text-left text-sm text-slate-500 dark:text-slate-400">
                <li>• POSITIVE or NEGATIVE sentiment</li>
                <li>• One of six telecom complaint categories</li>
                <li>• Confidence scores for both predictions</li>
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
