import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";

export const apiClient = axios.create({ baseURL: BASE_URL, timeout: 30_000 });

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

apiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      // Don't redirect on auth endpoints — they handle 401 themselves
      const url = err.config?.url ?? "";
      if (!url.includes("/auth/")) {
        // Only redirect if the token that caused this 401 is still the active token.
        // If a new token was written to localStorage while this request was in-flight
        // the 401 is stale — discard it so we don't blow away the new token.
        const reqToken = ((err.config?.headers?.Authorization ?? "") as string)
          .replace("Bearer ", "")
          .trim() || null;
        const currentToken = localStorage.getItem("access_token");
        if (reqToken === currentToken) {
          localStorage.removeItem("access_token");
          localStorage.removeItem("current_user");
          // On auth-free pages (signup, login, etc.) a stale 401 from AuthContext's
          // refreshUser fires after docker down -v wipes user data. Clear the bad token
          // but stay on page — don't redirect, the user is not yet logged in.
          const authFreePages = ["/signup", "/login", "/verify-otp", "/forgot-password", "/subscription"];
          const onAuthFreePage = authFreePages.some(p => window.location.pathname === p);
          if (!onAuthFreePage) {
            window.location.href = "/login";
          }
        }
      }
    }
    return Promise.reject(err);
  }
);
