import axios from "axios";

const baseURL = (
  import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

const api = axios.create({ baseURL });

function cleanParams(params) {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );
}

export function getErrorMessage(error) {
  const detail = error?.response?.data?.detail;

  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    return detail
      .map((item) => item?.msg || JSON.stringify(item))
      .join("; ");
  }

  if (detail) {
    return JSON.stringify(detail);
  }

  if (error?.code === "ERR_NETWORK") {
    return `Cannot reach the TeleSense API at ${baseURL}. Is the backend running?`;
  }

  if (error?.response?.status === 413) {
    return "The CSV file is too large. The batch limit is 500 rows.";
  }

  if (error?.response?.status === 415) {
    return "Unsupported file type. Please upload a .csv file.";
  }

  return error?.message || "Something went wrong. Please try again.";
}

export async function getHealth() {
  const { data } = await api.get("/health", { timeout: 15000 });
  return data;
}

export async function analyzeFeedback(text) {
  const { data } = await api.post(
    "/feedback/analyze",
    { text },
    { timeout: 120000 },
  );
  return data;
}

export async function uploadFeedbackBatch(file) {
  const formData = new FormData();
  formData.append("file", file);

  const { data } = await api.post("/feedback/batch", formData, {
    timeout: 600000,
  });
  return data;
}

export async function listFeedback(params = {}) {
  const { data } = await api.get("/feedback", {
    params: cleanParams(params),
    timeout: 30000,
  });
  return data;
}

export async function getAnalyticsSummary() {
  const { data } = await api.get("/analytics/summary", { timeout: 30000 });
  return data;
}

export async function getAnalyticsTrends(params = {}) {
  const { data } = await api.get("/analytics/trends", {
    params: cleanParams(params),
    timeout: 30000,
  });
  return data;
}
