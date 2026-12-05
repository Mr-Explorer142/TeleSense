export const CATEGORIES = [
  "network coverage",
  "internet speed",
  "billing and recharge",
  "customer service",
  "packages and offers",
  "app issues",
];

export const SENTIMENTS = ["POSITIVE", "NEGATIVE"];

export const SENTIMENT_COLORS = {
  POSITIVE: "#10b981",
  NEGATIVE: "#f43f5e",
};

export const CATEGORY_COLOR = "#4f46e5";
export const TREND_COUNT_COLOR = "#4f46e5";
export const TREND_NEGATIVE_COLOR = "#f43f5e";

export function formatCategory(category) {
  if (!category) {
    return "Uncategorized";
  }
  return category.charAt(0).toUpperCase() + category.slice(1);
}

export function formatPercent(value) {
  const number = Number(value);
  return Number.isFinite(number) ? `${number.toFixed(1)}%` : "—";
}

export function formatScore(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2) : "—";
}

export function formatDate(value) {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDay(value) {
  if (!value) {
    return "";
  }
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}
