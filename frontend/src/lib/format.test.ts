import { describe, it, expect } from "vitest";

function formatPrice(price: number): string {
  return price.toLocaleString("vi-VN") + "đ";
}

function formatScore(score: number): string {
  return `${Math.round(score)}/100`;
}

function scoreLabel(score: number): string {
  if (score >= 80) return "Tốt";
  if (score >= 60) return "Khá";
  if (score >= 40) return "Trung bình";
  return "Kém";
}

describe("format utilities", () => {
  describe("formatPrice", () => {
    it("formats 169000 as 169.000đ", () => {
      expect(formatPrice(169000)).toBe("169.000đ");
    });

    it("formats 1599000 as 1.599.000đ", () => {
      expect(formatPrice(1599000)).toBe("1.599.000đ");
    });

    it("formats 0 as 0đ", () => {
      expect(formatPrice(0)).toBe("0đ");
    });
  });

  describe("formatScore", () => {
    it("formats score with /100 suffix", () => {
      expect(formatScore(72.4)).toBe("72/100");
    });

    it("rounds decimal scores", () => {
      expect(formatScore(88.9)).toBe("89/100");
    });
  });

  describe("scoreLabel", () => {
    it('returns "Tốt" for scores >= 80', () => {
      expect(scoreLabel(85)).toBe("Tốt");
      expect(scoreLabel(80)).toBe("Tốt");
    });

    it('returns "Khá" for scores >= 60', () => {
      expect(scoreLabel(70)).toBe("Khá");
      expect(scoreLabel(60)).toBe("Khá");
    });

    it('returns "Trung bình" for scores >= 40', () => {
      expect(scoreLabel(50)).toBe("Trung bình");
    });

    it('returns "Kém" for scores < 40', () => {
      expect(scoreLabel(30)).toBe("Kém");
    });
  });
});
