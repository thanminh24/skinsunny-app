export const DISEASE_LABELS_VI: Record<string, string> = {
  "HORMONAL ACNE": "Mụn nội tiết",
  "BLACKHEADS": "Mụn đầu đen",
  "SEBACEOUS FILAMENTS": "Sợi bã nhờn",
  "RAZOR BUMPS": "Mụn do cạo râu",
  "LARGE PORES ON FACE": "Lỗ chân lông to",
  "DRY SKIN": "Da khô",
  "ROUGH TEXTURE ON FACE": "Da sần sùi",
  "DULL SKIN": "Da xỉn màu",
  "DARK SPOTS ON FACE": "Thâm/Nám",
  "DARK CIRCLES ON FACE": "Thâm quầng mắt",
  "FOREHEAD WRINKLES": "Nếp nhăn trán",
  "UNDER-EYE WRINKLES": "Nếp nhăn dưới mắt",
  "EYE BAGS": "Bọng mắt",
  "OILY SKIN": "Da dầu",
  "FACE REDNESS": "Đỏ da mặt",
  "balanced": "Cân bằng",
};

export function toDiseaseVI(name: string): string {
  const normalized = (name ?? "").trim();
  const normalizedSpaces = normalized.replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  const upper = normalizedSpaces.toUpperCase();
  return DISEASE_LABELS_VI[normalized] ?? DISEASE_LABELS_VI[upper] ?? normalizedSpaces;
}
