import { useEffect, useMemo, useRef, useState } from "react";

import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import Pagination from "../components/Pagination";
import SentimentBadge from "../components/SentimentBadge";
import {
  AlertIcon,
  CheckIcon,
  InboxIcon,
  RefreshIcon,
  UploadIcon,
} from "../components/icons";
import {
  CATEGORIES,
  SENTIMENTS,
  formatCategory,
  formatDate,
  formatScore,
} from "../constants";
import {
  getErrorMessage,
  listFeedback,
  uploadFeedbackBatch,
} from "../services/api";

const EMPTY_FILTERS = {
  category: "",
  sentiment: "",
  dateFrom: "",
  dateTo: "",
};

const PAGE_SIZES = [10, 20, 50];

const inputClasses =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20";

const labelClasses =
  "text-sm font-medium text-slate-700 dark:text-slate-300";

export default function Feedback() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [applied, setApplied] = useState(EMPTY_FILTERS);
  const [filterError, setFilterError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [uploadError, setUploadError] = useState("");
  const fileInputRef = useRef(null);

  const hasFilters = useMemo(
    () => Object.values(applied).some(Boolean),
    [applied],
  );

  useEffect(() => {
    let ignore = false;

    async function fetchPage() {
      setLoading(true);
      setError("");

      const params = { page, page_size: pageSize };
      if (applied.category) params.category = applied.category;
      if (applied.sentiment) params.sentiment = applied.sentiment;
      if (applied.dateFrom) params.date_from = applied.dateFrom;
      if (applied.dateTo) params.date_to = applied.dateTo;

      try {
        const result = await listFeedback(params);
        if (!ignore) {
          setData(result);
          if (result.pages > 0 && page > result.pages) {
            setPage(result.pages);
          }
        }
      } catch (err) {
        if (!ignore) {
          setError(getErrorMessage(err));
          setData(null);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    fetchPage();
    return () => {
      ignore = true;
    };
  }, [page, pageSize, applied, refreshKey]);

  function updateDraft(field, value) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function handleApply(event) {
    event.preventDefault();

    if (draft.dateFrom && draft.dateTo && draft.dateFrom > draft.dateTo) {
      setFilterError("Start date must be on or before end date.");
      return;
    }

    setFilterError("");
    setPage(1);
    setApplied({ ...draft });
  }

  function handleReset() {
    setFilterError("");
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
  }

  function handlePageSizeChange(event) {
    setPageSize(Number(event.target.value));
    setPage(1);
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setUploadResult(null);
    setUploadError("");
  }

  async function handleUpload() {
    if (!selectedFile) {
      return;
    }

    setUploading(true);
    setUploadError("");
    setUploadResult(null);

    try {
      const result = await uploadFeedbackBatch(selectedFile);
      setUploadResult(result);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setRefreshKey((key) => key + 1);
    } catch (err) {
      setUploadError(getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  const items = data?.items ?? [];
  const pages = data?.pages ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
          Feedback
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Browse stored feedback, filter the records, or import a CSV batch for
          analysis.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <form
          onSubmit={handleApply}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6 xl:col-span-2"
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Filters
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={labelClasses}>Category</span>
              <select
                value={draft.category}
                onChange={(event) => updateDraft("category", event.target.value)}
                className={inputClasses}
              >
                <option value="">All categories</option>
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {formatCategory(category)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className={labelClasses}>Sentiment</span>
              <select
                value={draft.sentiment}
                onChange={(event) =>
                  updateDraft("sentiment", event.target.value)
                }
                className={inputClasses}
              >
                <option value="">All sentiments</option>
                {SENTIMENTS.map((sentiment) => (
                  <option key={sentiment} value={sentiment}>
                    {sentiment}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className={labelClasses}>From date</span>
              <input
                type="date"
                value={draft.dateFrom}
                max={draft.dateTo || undefined}
                onChange={(event) =>
                  updateDraft("dateFrom", event.target.value)
                }
                className={inputClasses}
              />
            </label>

            <label className="block">
              <span className={labelClasses}>To date</span>
              <input
                type="date"
                value={draft.dateTo}
                min={draft.dateFrom || undefined}
                onChange={(event) => updateDraft("dateTo", event.target.value)}
                className={inputClasses}
              />
            </label>
          </div>

          {filterError ? (
            <p className="mt-3 text-sm text-rose-600 dark:text-rose-400">
              {filterError}
            </p>
          ) : null}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              Apply filters
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RefreshIcon className="h-4 w-4" />
              Reset
            </button>
          </div>
        </form>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Import CSV
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Upload a UTF-8 CSV with a <code>text</code> column. Up to 500 rows;
            empty or invalid rows are skipped.
          </p>

          <input
            ref={fileInputRef}
            id="csv-upload"
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="sr-only"
          />
          <label
            htmlFor="csv-upload"
            className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition-colors hover:border-indigo-300 hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10"
          >
            <UploadIcon className="h-5 w-5 text-indigo-600 dark:text-indigo-300" />
            <span className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              {selectedFile ? selectedFile.name : "Choose a CSV file"}
            </span>
            <span className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {selectedFile
                ? `${Math.max(1, Math.round(selectedFile.size / 1024))} KB selected`
                : "Click to browse"}
            </span>
          </label>

          <button
            type="button"
            onClick={handleUpload}
            disabled={!selectedFile || uploading}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-400"
          >
            {uploading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                Analyzing CSV…
              </>
            ) : (
              <>
                <UploadIcon className="h-4 w-4" />
                Upload and analyze
              </>
            )}
          </button>

          {uploadError ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
            >
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          ) : null}

          {uploadResult ? (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
              <p className="flex items-center gap-2 font-semibold">
                <CheckIcon className="h-4 w-4" />
                Saved {uploadResult.saved} of {uploadResult.total_rows} rows
              </p>
              {uploadResult.skipped > 0 ? (
                <p className="mt-1 text-emerald-700 dark:text-emerald-300">
                  {uploadResult.skipped} row
                  {uploadResult.skipped === 1 ? "" : "s"} skipped.
                </p>
              ) : null}

              {uploadResult.summary?.sentiment_counts &&
              Object.keys(uploadResult.summary.sentiment_counts).length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {Object.entries(uploadResult.summary.sentiment_counts).map(
                    ([key, value]) => (
                      <span
                        key={key}
                        className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200 dark:bg-slate-900 dark:text-emerald-300 dark:ring-emerald-500/30"
                      >
                        {key}: {value}
                      </span>
                    ),
                  )}
                </div>
              ) : null}

              {uploadResult.skipped_rows?.length > 0 ? (
                <ul className="mt-2 space-y-1 text-xs text-emerald-700 dark:text-emerald-300">
                  {uploadResult.skipped_rows.slice(0, 5).map((row) => (
                    <li key={`${row.row}-${row.reason}`}>
                      Row {row.row}: {row.reason}
                    </li>
                  ))}
                  {uploadResult.skipped_rows.length > 5 ? (
                    <li>
                      …and {uploadResult.skipped_rows.length - 5} more skipped
                      rows.
                    </li>
                  ) : null}
                </ul>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Feedback records
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {data
                ? `${data.total} matching record${data.total === 1 ? "" : "s"}`
                : "Loading records"}
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            Rows per page
            <select
              value={pageSize}
              onChange={handlePageSizeChange}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        </div>

        {loading ? (
          <div className="p-4 sm:p-6">
            <LoadingState label="Loading feedback…" />
          </div>
        ) : error ? (
          <div className="p-4 sm:p-6">
            <ErrorState
              message={error}
              onRetry={() => setRefreshKey((key) => key + 1)}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="p-4 sm:p-6">
            <EmptyState
              title={hasFilters ? "No matching feedback" : "No feedback yet"}
              description={
                hasFilters
                  ? "No records match the selected filters. Try widening the date range or resetting the filters."
                  : "There is no stored feedback. Run the seed script to add synthetic sample data, or submit feedback from the Analyze page."
              }
              icon={InboxIcon}
            >
              {!hasFilters ? (
                <code className="block rounded-xl bg-slate-900 px-4 py-3 text-left text-sm text-slate-100 dark:bg-slate-950 dark:ring-1 dark:ring-slate-800">
                  .\.venv\Scripts\python.exe scripts\seed_data.py
                </code>
              ) : null}
            </EmptyState>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    ID
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Feedback
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Sentiment
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Category
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Scores
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Created
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/50"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-500 dark:text-slate-400">
                      #{item.id}
                    </td>
                    <td className="px-4 py-3">
                      <p
                        className="max-w-md truncate text-slate-800 dark:text-slate-200"
                        title={item.text}
                      >
                        {item.text}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <SentimentBadge sentiment={item.sentiment} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30">
                        {formatCategory(item.category)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="block">
                        Sentiment: {formatScore(item.sentiment_score)}
                      </span>
                      <span className="block">
                        Category: {formatScore(item.category_score)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500 dark:text-slate-400">
                      {formatDate(item.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={page}
          pages={pages}
          total={data?.total ?? 0}
          onPageChange={setPage}
        />
      </section>
    </div>
  );
}
