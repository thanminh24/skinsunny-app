import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { AuthProvider, useAuth } from "./AuthContext";

function wrapper({ children }: { children: React.ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}

describe("AuthContext", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("starts unauthenticated with no stored token", () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.token).toBeNull();
  });

  it("restores auth state from localStorage on mount", () => {
    localStorage.setItem("access_token", "stored-jwt");
    localStorage.setItem(
      "current_user",
      JSON.stringify({ id: "1", full_name: "Test", email: "test@example.com", skin_concerns: [] })
    );

    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.token).toBe("stored-jwt");
    expect(result.current.user?.full_name).toBe("Test");
  });

  it("login() persists token and user to localStorage", () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    const user = {
      id: "u1",
      full_name: "Demo User",
      email: "demo@test.com",
      skin_concerns: [],
      is_active: true,
      is_email_verified: true,
      onboarding_completed: false,
      plan_type: "trial",
      plan_started_at: null,
      plan_expires_at: null,
      plan_days_remaining: 7,
      must_choose_subscription: false,
      subscription_notice: null,
      phone: null,
      date_of_birth: null,
      gender: null,
      skin_type: null,
      avatar_url: null,
      display_name: null,
      skin_sensitivity: null,
    };

    act(() => {
      result.current.login("jwt-token-abc", user);
    });

    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.token).toBe("jwt-token-abc");
    expect(result.current.user?.full_name).toBe("Demo User");
    expect(localStorage.getItem("access_token")).toBe("jwt-token-abc");
    expect(JSON.parse(localStorage.getItem("current_user")!).full_name).toBe("Demo User");
  });

  it("logout() clears state and removes localStorage keys", () => {
    localStorage.setItem("access_token", "test");
    localStorage.setItem("current_user", JSON.stringify({ id: "1", full_name: "X", email: "x@x.com", skin_concerns: [] }));

    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.isAuthenticated).toBe(true);

    act(() => {
      result.current.logout();
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.token).toBeNull();
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(localStorage.getItem("current_user")).toBeNull();
  });

  it("throws error when useAuth used outside AuthProvider", () => {
    // Suppress console.error for this test
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useAuth())).toThrow("useAuth must be inside AuthProvider");
    spy.mockRestore();
  });
});
