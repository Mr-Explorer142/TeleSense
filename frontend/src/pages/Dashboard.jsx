import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import StatCard from "../components/StatCard";
import { ChatIcon, SparkIcon, TrendingIcon } from "../components/icons";
import {
  CATEGORY_COLOR,
  SENTIMENT_COLORS,
  TREND_COUNT_COLOR,
  TREND_NEGATIVE_COLOR,
  formatCategory,
  formatDay,
  formatPercent,
} from "../constants";
import {
  getAnalyticsSummary,
  getAnalyticsTrends,
  getErrorMessage,
} from "../services/api";
import { useTheme } from "../theme";

function ChartCard({ title, description, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {description}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function TrendTooltip({ active, payload, label }) {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <p className="font-semibold text-slate-900 dark:text-slate-100">
        {formatDay(label)}
      </p>
      {payload.map((item) => (
        <p
          key={item.dataKey}
          className="mt-0.5 text-slate-600 dark:text-slate-300"
        >
          <span
            className="mr-1.5 inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: item.color }}
          />
          {item.name}:{" "}
          <span className="font-medium text-slate-900 dark:text-slate-100">
            {item.dataKey === "negative_rate"
              ? formatPercent(item.value)
              : item.value}
          </span>
        </p>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const { isDark } = useTheme();
  const [summary, setSummary] = useState(null);
  const [trends, setTrends] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [summaryData, trendsData] = await Promise.all([
        getAnalyticsSummary(),
        getAnalyticsTrends(),
      ]);
      setSummary(summaryData);
      setTrends(trendsData);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const categoryData = useMemo(() => {
    if (!summary) {
      return [];
    }
    return [...summary.category_counts].sort((a, b) => b.count - a.count);
  }, [summary]);

  const negativeSplit = summary?.sentiment_split?.find(
    (item) => item.sentiment === "NEGATIVE",
  );
  const topCategory = summary?.top_complaint_category;

  const gridStroke = isDark ? "#1e293b" : "#e2e8f0";
  const axisTick = { fontSize: 12, fill: isDark ? "#94a3b8" : "#64748b" };
  const categoryTick = { fontSize: 12, fill: isDark ? "#cbd5e1" : "#475569" };
  const pieStroke = isDark ? "#0f172a" : "#ffffff";

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader />
        <LoadingState label="Loading analytics…" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader />
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }

  if (!summary || summary.total_feedback === 0) {
    return (
      <div className="space-y-6">
        <PageHeader />
        <EmptyState
          title="No feedback to analyze yet"
          description="TeleSense has not received any feedback. Seed the database with synthetic sample data, then reload this page."
          icon={SparkIcon}
        >
          <div className="text-left">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Run from the project root
            </p>
            <code className="block rounded-xl bg-slate-900 px-4 py-3 text-sm text-slate-100 dark:bg-slate-950 dark:ring-1 dark:ring-slate-800">
              .\.venv\Scripts\python.exe scripts\seed_data.py
            </code>
          </div>
        </EmptyState>
      </div>
    );
  }

  const trendPoints = trends?.points ?? [];

  return (
    <div className="space-y-6">
      <PageHeader onRefresh={load} />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total feedback"
          value={summary.total_feedback.toLocaleString()}
          hint="All records in the database"
          icon={ChatIcon}
          tone="indigo"
        />
        <StatCard
          label="Negative sentiment"
          value={formatPercent(negativeSplit?.percentage ?? 0)}
          hint={`${negativeSplit?.count ?? 0} negative record${
            (negativeSplit?.count ?? 0) === 1 ? "" : "s"
          }`}
          icon={TrendingIcon}
          tone="rose"
        />
        <StatCard
          label="Top complaint category"
          value={formatCategory(topCategory)}
          hint="Category with the most negative feedback"
          icon={SparkIcon}
          tone="amber"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <ChartCard
          title="Sentiment split"
          description="Share of positive and negative feedback."
        >
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={summary.sentiment_split}
                  dataKey="count"
                  nameKey="sentiment"
                  innerRadius={60}
                  outerRadius={95}
                  paddingAngle={3}
                  stroke={pieStroke}
                  strokeWidth={2}
                >
                  {summary.sentiment_split.map((entry) => (
                    <Cell
                      key={entry.sentiment}
                      fill={SENTIMENT_COLORS[entry.sentiment] || "#94a3b8"}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value, name) => [
                    `${value} (${formatPercent(
                      summary.sentiment_split.find(
                        (item) => item.sentiment === name,
                      )?.percentage ?? 0,
                    )})`,
                    name,
                  ]}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Feedback by category"
          description="Total feedback volume for each complaint category."
        >
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryData}
                layout="vertical"
                margin={{ top: 4, right: 16, bottom: 0, left: 8 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={gridStroke}
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={axisTick}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  width={150}
                  tickFormatter={formatCategory}
                  tick={categoryTick}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => [`${value} records`, "Feedback"]}
                  labelFormatter={formatCategory}
                />
                <Bar
                  dataKey="count"
                  fill={CATEGORY_COLOR}
                  radius={[0, 6, 6, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <ChartCard
        title="Daily trend"
        description="Feedback volume and negative rate per day."
      >
        {trendPoints.length === 0 ? (
          <div className="flex h-72 items-center justify-center rounded-xl border border-dashed border-slate-300 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            No trend data for this period.
          </div>
        ) : (
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={trendPoints}
                margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatDay}
                  tick={axisTick}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  yAxisId="left"
                  allowDecimals={false}
                  tick={axisTick}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 100]}
                  tickFormatter={(value) => `${value}%`}
                  tick={axisTick}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<TrendTooltip />} />
                <Legend />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="total_count"
                  name="Feedback volume"
                  stroke={TREND_COUNT_COLOR}
                  strokeWidth={2.5}
                  dot={{ r: 2.5, strokeWidth: 0, fill: TREND_COUNT_COLOR }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="negative_rate"
                  name="Negative rate"
                  stroke={TREND_NEGATIVE_COLOR}
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  dot={false}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>
    </div>
  );
}

function PageHeader({ onRefresh }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
          Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          A live view of sentiment, complaint categories, and daily feedback
          trends.
        </p>
      </div>
      {onRefresh ? (
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center justify-center gap-2 self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400"
        >
          Refresh data
        </button>
      ) : null}
    </div>
  );
}
