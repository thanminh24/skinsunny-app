import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useApi } from "./use-api";
import { apiClient } from "./api-client";

vi.mock("./api-client", () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

describe("useApi", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns loading=true initially while fetching", () => {
    vi.mocked(apiClient.get).mockReturnValue(new Promise(() => {})); // never resolves

    const { result } = renderHook(() => useApi<{ name: string }>("/test"));
    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it("returns data after successful fetch", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { name: "Test Data" },
      status: 200,
      statusText: "OK",
      headers: {},
      config: {} as any,
    });

    const { result } = renderHook(() => useApi<{ name: string }>("/test"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.data).toEqual({ name: "Test Data" });
    expect(result.current.error).toBeNull();
  });

  it("returns error message on failed fetch", async () => {
    const mockError = {
      response: { data: { detail: "Lỗi máy chủ" } },
      isAxiosError: true,
    };
    vi.mocked(apiClient.get).mockRejectedValue(mockError);

    const { result } = renderHook(() => useApi<unknown>("/test"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.data).toBeNull();
    expect(result.current.error).toBe("Lỗi máy chủ");
  });

  it("returns generic error when no detail in response", async () => {
    vi.mocked(apiClient.get).mockRejectedValue(new Error("Network Error"));

    const { result } = renderHook(() => useApi<unknown>("/test"));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBe("Lỗi kết nối");
  });

  it("refetch triggers a new API call", async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({
        data: { count: 1 },
        status: 200,
        statusText: "OK",
        headers: {},
        config: {} as any,
      })
      .mockResolvedValueOnce({
        data: { count: 2 },
        status: 200,
        statusText: "OK",
        headers: {},
        config: {} as any,
      });

    const { result } = renderHook(() => useApi<{ count: number }>("/test"));

    await waitFor(() => {
      expect(result.current.data?.count).toBe(1);
    });

    // Trigger refetch
    await waitFor(() => {
      result.current.refetch();
    });

    await waitFor(() => {
      expect(result.current.data?.count).toBe(2);
    });

    expect(apiClient.get).toHaveBeenCalledTimes(2);
  });

  it("skips fetch when url is null", () => {
    const { result } = renderHook(() => useApi<unknown>(null));
    expect(result.current.loading).toBe(false);
    expect(apiClient.get).not.toHaveBeenCalled();
  });
});
