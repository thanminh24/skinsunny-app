import axios from "axios";

// Default to relative path so Vite proxy (→ nginx → backend) handles routing.
// Override VITE_API_BASE_URL for production deployments.
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";
const TOKEN_KEY = "admin_portal_token";

export const apiClient = axios.create({ baseURL: BASE_URL, timeout: 30_000 });

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// On 401/403 (expired or revoked token) outside of the login call, clear state and reload
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthCall = error.config?.url?.includes("/auth/login");
    if ((error.response?.status === 401 || error.response?.status === 403) && !isAuthCall) {
      clearToken();
      window.location.reload();
    }
    return Promise.reject(error);
  }
);

export function saveToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}
