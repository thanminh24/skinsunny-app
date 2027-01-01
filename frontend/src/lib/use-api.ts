import { useState, useEffect, useCallback } from "react";
import { apiClient } from "./api-client";
import { getApiErrorMessage } from "./api-error";

export function useApi<T>(url: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(() => {
    if (!url) return;
    setLoading(true);
    setError(null);
    apiClient.get<T>(url)
      .then((r) => setData(r.data))
      .catch((e) => setError(getApiErrorMessage(e, "Lỗi kết nối")))
      .finally(() => setLoading(false));
  }, [url, ...deps]);

  useEffect(() => { fetch(); }, [fetch]);

  return { data, loading, error, refetch: fetch };
}
