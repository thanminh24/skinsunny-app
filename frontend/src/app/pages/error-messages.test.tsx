import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { AxiosError, AxiosHeaders } from "axios";
import { Toaster } from "sonner";
import { ForgotPasswordPage } from "./ForgotPasswordPage";
import { ProductDetailPage } from "./products/ProductDetailPage";
import { SurveyPage } from "./SurveyPage";
import { apiClient } from "../../lib/api-client";

vi.mock("../../lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

function validationError() {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError("Unprocessable", "422", config, null, {
    status: 422,
    statusText: "",
    headers: {},
    config,
    data: { detail: [{ type: "value_error", loc: ["body"], msg: "value is not a valid email address: no dot" }] },
  });
}

describe("pages after a server answer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.get).mockResolvedValue({ data: null });
  });

  it("shows a validation error as text instead of a blank page", async () => {
    vi.mocked(apiClient.post).mockRejectedValue(validationError());
    const { container } = render(<MemoryRouter><Toaster /><ForgotPasswordPage /></MemoryRouter>);
    fireEvent.change(container.querySelector("input")!, { target: { value: "a@b" } });
    fireEvent.submit(container.querySelector("form")!);
    expect(await screen.findByText("Email không hợp lệ")).toBeTruthy();
  });

  it("sends the feedback form to the server", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: {} });
    render(<MemoryRouter><SurveyPage /></MemoryRouter>);
    fireEvent.click(screen.getAllByRole("tab")[1]);
    fireEvent.click(await screen.findByRole("button", { name: "Mở form góp ý" }));
    fireEvent.click(await screen.findByText("Chọn loại góp ý..."));
    fireEvent.click(await screen.findByText("Báo lỗi"));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: " Nút bị lỗi " } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi góp ý" }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalled());
    const [url, form] = vi.mocked(apiClient.post).mock.calls[0];
    expect(url).toBe("/feedback");
    expect((form as FormData).get("message")).toBe("Nút bị lỗi");
  });

  it("does not call an ingredient without data safe, and un-likes at once", async () => {
    const product = { id: "p", name: "Serum", ingredients: [] };
    const ingredients = [{ ingredient: { id: "i", name: "Retinol", safety_level: null }, is_key_ingredient: true }];
    vi.mocked(apiClient.get).mockImplementation(async (url: string) => ({
      data: url.endsWith("conflicts") ? [] : { product, ingredients, is_favorite: true },
    }));
    vi.mocked(apiClient.delete).mockResolvedValue({ data: {} });
    const { container } = render(
      <MemoryRouter initialEntries={["/products/p"]}>
        <Routes><Route path="/products/:id" element={<ProductDetailPage />} /></Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText("Chưa có dữ liệu an toàn (1)")).toBeTruthy();
    expect(screen.queryByText(/^An toàn \(/)).toBeNull();
    const heart = () => container.querySelector(".lucide-heart") as SVGElement;
    expect(heart().style.fill).not.toBe("none");
    fireEvent.click(heart().closest("button")!);
    await waitFor(() => expect(heart().style.fill).toBe("none"));
  });
});
