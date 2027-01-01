import { describe, it, expect, beforeEach, vi } from "vitest";

describe("apiClient", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  it("creates an axios instance with correct base URL and timeout", async () => {
    const { apiClient } = await import("./api-client");
    expect(apiClient.defaults.baseURL).toContain("/api/v1");
    expect(apiClient.defaults.timeout).toBe(30000);
  });

  it("interceptor attaches Bearer token when present in localStorage", async () => {
    localStorage.setItem("access_token", "test-jwt-token-123");

    const { apiClient } = await import("./api-client");

    // Get the request interceptor
    const requestInterceptor = (apiClient.interceptors.request as any).handlers[0];
    expect(requestInterceptor).toBeDefined();

    const config = { headers: {} as Record<string, string> };
    const result = requestInterceptor.fulfilled(config);

    expect(result.headers.Authorization).toBe("Bearer test-jwt-token-123");
  });

  it("interceptor does not attach header when no token", async () => {
    const { apiClient } = await import("./api-client");

    const requestInterceptor = (apiClient.interceptors.request as any).handlers[0];
    const config = { headers: {} as Record<string, string> };
    const result = requestInterceptor.fulfilled(config);

    expect(result.headers.Authorization).toBeUndefined();
  });

  it("response interceptor redirects on 401", async () => {
    localStorage.setItem("access_token", "old-token");

    const { apiClient } = await import("./api-client");

    // Simulate a 401 error through the response interceptor
    const responseInterceptor = (apiClient.interceptors.response as any).handlers[0];
    const err = {
      response: { status: 401 },
      config: { headers: { Authorization: "Bearer old-token" } },
      isAxiosError: true,
    };

    // The interceptor should reject with the error after clearing localStorage
    try {
      await responseInterceptor.rejected(err);
    } catch (e) {
      expect(e).toBe(err);
    }

    expect(localStorage.getItem("access_token")).toBeNull();
  });

  it("response interceptor passes through non-401 errors", async () => {
    const { apiClient } = await import("./api-client");

    const responseInterceptor = (apiClient.interceptors.response as any).handlers[0];
    const err = {
      response: { status: 500, data: { detail: "Server error" } },
      config: {},
      isAxiosError: true,
    };

    try {
      await responseInterceptor.rejected(err);
    } catch (e) {
      expect(e).toBe(err);
    }
  });
});
