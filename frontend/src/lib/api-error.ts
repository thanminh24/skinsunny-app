import axios from "axios";

/** Removes the server library's prefix and translates its e-mail message. */
function readableMessage(message: string): string {
  if (message.startsWith("value is not a valid email address")) return "Email không hợp lệ";
  return message.replace(/^Value error, /, "");
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) return fallback;
  const detail = error.response?.data?.detail;
  if (detail === undefined || detail === null) return fallback;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const messages = detail
      .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
      .map((item) => (typeof item.msg === "string" ? readableMessage(item.msg) : null))
      .filter(Boolean);
    return messages.length > 0 ? messages.join("; ") : fallback;
  }
  if (typeof detail === "object" && detail !== null) {
    const msg = (detail as Record<string, unknown>).message ?? (detail as Record<string, unknown>).msg;
    if (typeof msg === "string") return msg;
  }
  return fallback;
}

export interface QualityRejectionDetail {
  message: string;
  quality_reason?: string | null;
  lighting_score?: number;
  focus_score?: number;
  angle_score?: number;
}

export function getQualityRejectionFromError(error: unknown): QualityRejectionDetail | null {
  if (!axios.isAxiosError(error) || error.response?.status !== 422) return null;
  const detail = error.response?.data?.detail;
  if (typeof detail !== "object" || detail === null) return null;
  const payload = detail as Record<string, unknown>;
  if (payload.quality_rejected !== true) return null;
  const message =
    (typeof payload.message === "string" && payload.message) ||
    (typeof payload.quality_reason === "string" && payload.quality_reason) ||
    "Ảnh không đạt chất lượng";
  return {
    message,
    quality_reason: typeof payload.quality_reason === "string" ? payload.quality_reason : null,
    lighting_score: typeof payload.lighting_score === "number" ? payload.lighting_score : undefined,
    focus_score: typeof payload.focus_score === "number" ? payload.focus_score : undefined,
    angle_score: typeof payload.angle_score === "number" ? payload.angle_score : undefined,
  };
}
