import { test, expect } from "@playwright/test";

const API_URL = "http://localhost:8000";

test.describe("Backend API Health", () => {
  test("GET /health returns ok", async ({ request }) => {
    const resp = await request.get(`${API_URL}/health`);
    expect(resp.status()).toBe(200);
    const body = await resp.json();
    expect(body.status).toBe("ok");
    expect(body.service).toBe("SkinSunny Backend");
    expect(body.environment).toBe("development");
  });

  test("GET /health/live returns ok", async ({ request }) => {
    const resp = await request.get(`${API_URL}/health/live`);
    expect(resp.status()).toBe(200);
  });

  test("GET /health/ready returns ok", async ({ request }) => {
    const resp = await request.get(`${API_URL}/health/ready`);
    expect(resp.status()).toBe(200);
  });

  test("POST /api/v1/auth/login with demo account succeeds", async ({ request }) => {
    const resp = await request.post(`${API_URL}/api/v1/auth/login`, {
      data: { email: "demo@skinsunny.app", password: "password123" },
    });
    expect(resp.status()).toBe(200);
    const body = await resp.json();
    expect(body.access_token).toBeDefined();
    expect(body.user.email).toBe("demo@skinsunny.app");
    expect(body.user.is_active).toBe(true);
  });

  test("POST /api/v1/auth/login with wrong credentials returns 401", async ({ request }) => {
    const resp = await request.post(`${API_URL}/api/v1/auth/login`, {
      data: { email: "wrong@example.com", password: "wrong" },
    });
    expect(resp.status()).toBe(401);
  });

  test("POST /api/v1/auth/register creates new user", async ({ request }) => {
    const uniqueEmail = `e2e-${Date.now()}@test.com`;
    const resp = await request.post(`${API_URL}/api/v1/auth/register`, {
      data: {
        full_name: "E2E Test User",
        email: uniqueEmail,
        password: "TestPass123!",
        age: 30,
        gender: "nam",
      },
    });
    expect(resp.status()).toBe(200);
    const body = await resp.json();
    expect(body.access_token).toBeDefined();
    expect(body.user.email).toBe(uniqueEmail);
  });

  test("GET /docs returns swagger UI", async ({ request }) => {
    const resp = await request.get(`${API_URL}/docs`);
    expect(resp.status()).toBe(200);
    const text = await resp.text();
    expect(text).toContain("swagger");
  });
});
