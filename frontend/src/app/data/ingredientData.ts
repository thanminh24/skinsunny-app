export interface Ingredient {
  name: string;
  nameEn: string;
  category: string;
  activeGroup: string;
  concentration?: string;
  benefits: string[];
  concerns: string[];
  compatibility: {
    goodWith: string[];
    badWith: string[];
  };
  pH?: string;
  strength?: "mild" | "moderate" | "strong";
}

export const ingredientDatabase: Record<string, Ingredient> = {
  "niacinamide": {
    name: "Niacinamide",
    nameEn: "Niacinamide (Vitamin B3)",
    category: "Vitamin",
    activeGroup: "Brightening",
    benefits: [
      "Làm sáng da, mờ thâm",
      "Thu nhỏ lỗ chân lông",
      "Cân bằng dầu",
      "Tăng cường hàng rào da"
    ],
    concerns: ["Có thể gây đỏ ở nồng độ cao (>10%)"],
    compatibility: {
      goodWith: ["Hyaluronic Acid", "Peptides", "Ceramides"],
      badWith: ["Vitamin C (ở pH thấp)", "AHA/BHA (cùng lúc có thể kích ứng)"]
    },
    strength: "mild"
  },
  "salicylic-acid": {
    name: "Salicylic Acid",
    nameEn: "Salicylic Acid (BHA)",
    category: "Acid",
    activeGroup: "BHA (Beta Hydroxy Acid)",
    concentration: "0.5-2%",
    benefits: [
      "Làm sạch sâu lỗ chân lông",
      "Trị mụn đầu đen, mụn cám",
      "Kiểm soát dầu nhờn",
      "Kháng viêm"
    ],
    concerns: [
      "Có thể gây khô, bong tróc",
      "Tăng độ nhạy cảm ánh sáng",
      "Không dùng cho bà bầu"
    ],
    compatibility: {
      goodWith: ["Niacinamide (riêng biệt)", "Hyaluronic Acid"],
      badWith: ["Retinol", "AHA", "Vitamin C", "Benzoyl Peroxide"]
    },
    pH: "3.0-4.0",
    strength: "moderate"
  },
  "hyaluronic-acid": {
    name: "Hyaluronic Acid",
    nameEn: "Hyaluronic Acid (HA)",
    category: "Humectant",
    activeGroup: "Hydration",
    benefits: [
      "Cấp ẩm sâu",
      "Giữ nước cho da",
      "Làm đầy da, giảm nếp nhăn",
      "An toàn cho mọi loại da"
    ],
    concerns: ["Cần dùng trên da ẩm để hiệu quả tối đa"],
    compatibility: {
      goodWith: ["Tất cả hoạt chất", "Niacinamide", "Retinol", "Vitamin C"],
      badWith: []
    },
    strength: "mild"
  },
  "retinol": {
    name: "Retinol",
    nameEn: "Retinol (Vitamin A)",
    category: "Retinoid",
    activeGroup: "Anti-aging",
    concentration: "0.1-1%",
    benefits: [
      "Chống lão hóa",
      "Tăng tốc tái tạo tế bào",
      "Giảm nếp nhăn",
      "Làm mờ thâm, đều màu da"
    ],
    concerns: [
      "Gây bong tróc, kích ứng (purging)",
      "Tăng độ nhạy cảm ánh sáng",
      "Không dùng cho bà bầu/cho con bú",
      "Cần thời gian thích nghi"
    ],
    compatibility: {
      goodWith: ["Hyaluronic Acid", "Ceramides", "Peptides"],
      badWith: ["AHA/BHA", "Vitamin C", "Benzoyl Peroxide"]
    },
    strength: "strong"
  },
  "vitamin-c": {
    name: "Vitamin C",
    nameEn: "Vitamin C (L-Ascorbic Acid)",
    category: "Vitamin",
    activeGroup: "Antioxidant + Brightening",
    concentration: "10-20%",
    benefits: [
      "Làm sáng da",
      "Chống oxy hóa",
      "Tăng sinh collagen",
      "Mờ thâm nám"
    ],
    concerns: [
      "Dễ oxy hóa (cần bảo quản kín)",
      "Có thể gây kích ứng ở pH thấp",
      "Không ổn định trong công thức"
    ],
    compatibility: {
      goodWith: ["Vitamin E", "Ferulic Acid", "Hyaluronic Acid"],
      badWith: ["Niacinamide (tranh cãi)", "Retinol", "AHA/BHA"]
    },
    pH: "2.0-3.5",
    strength: "moderate"
  },
  "glycolic-acid": {
    name: "Glycolic Acid",
    nameEn: "Glycolic Acid (AHA)",
    category: "Acid",
    activeGroup: "AHA (Alpha Hydroxy Acid)",
    concentration: "5-10%",
    benefits: [
      "Tẩy tế bào chết",
      "Làm sáng da",
      "Giảm nếp nhăn",
      "Đều màu da"
    ],
    concerns: [
      "Gây kích ứng, đỏ da",
      "Tăng độ nhạy cảm ánh sáng",
      "Không dùng cho da nhạy cảm"
    ],
    compatibility: {
      goodWith: ["Hyaluronic Acid", "Niacinamide (riêng biệt)"],
      badWith: ["Retinol", "BHA", "Vitamin C"]
    },
    pH: "3.0-4.0",
    strength: "strong"
  },
  "benzoyl-peroxide": {
    name: "Benzoyl Peroxide",
    nameEn: "Benzoyl Peroxide (BP)",
    category: "Antimicrobial",
    activeGroup: "Acne Treatment",
    concentration: "2.5-10%",
    benefits: [
      "Diệt khuẩn gây mụn",
      "Giảm viêm",
      "Ngăn mụn mới"
    ],
    concerns: [
      "Gây khô, bong tróc",
      "Có thể tẩy trắng vải",
      "Gây kích ứng ban đầu"
    ],
    compatibility: {
      goodWith: ["Hyaluronic Acid", "Ceramides"],
      badWith: ["Retinol", "AHA/BHA", "Vitamin C"]
    },
    strength: "strong"
  },
  "peptides": {
    name: "Peptides",
    nameEn: "Peptides",
    category: "Protein Fragment",
    activeGroup: "Anti-aging",
    benefits: [
      "Kích thích collagen",
      "Săn chắc da",
      "Giảm nếp nhăn",
      "Phục hồi da"
    ],
    concerns: [],
    compatibility: {
      goodWith: ["Tất cả hoạt chất", "Niacinamide", "Hyaluronic Acid", "Retinol"],
      badWith: []
    },
    strength: "mild"
  },
  "ceramides": {
    name: "Ceramides",
    nameEn: "Ceramides",
    category: "Lipid",
    activeGroup: "Barrier Repair",
    benefits: [
      "Phục hồi hàng rào da",
      "Giữ ẩm",
      "Giảm kích ứng",
      "Tăng cường độ bền da"
    ],
    concerns: [],
    compatibility: {
      goodWith: ["Tất cả hoạt chất"],
      badWith: []
    },
    strength: "mild"
  }
};

export const activeGroups = {
  "AHA": ["Glycolic Acid", "Lactic Acid", "Mandelic Acid"],
  "BHA": ["Salicylic Acid"],
  "Retinoid": ["Retinol", "Retinaldehyde", "Adapalene"],
  "Vitamin C": ["L-Ascorbic Acid", "Ascorbyl Glucoside", "Tetrahexyldecyl Ascorbate"],
  "Niacinamide": ["Niacinamide"],
  "Benzoyl Peroxide": ["Benzoyl Peroxide"],
  "Hydration": ["Hyaluronic Acid", "Glycerin", "Panthenol"],
  "Barrier Repair": ["Ceramides", "Cholesterol", "Fatty Acids"],
  "Antioxidant": ["Vitamin C", "Vitamin E", "Ferulic Acid", "Resveratrol"],
  "Anti-aging": ["Retinol", "Peptides", "Vitamin C"],
  "Brightening": ["Niacinamide", "Vitamin C", "Arbutin", "Kojic Acid"],
  "Acne Treatment": ["Salicylic Acid", "Benzoyl Peroxide", "Sulfur"]
};

export interface ConflictRule {
  type: "duplicate" | "acid-overlap" | "irritation" | "incompatible";
  severity: "warning" | "danger";
  message: string;
}

export const detectConflicts = (ingredients: string[]): ConflictRule[] => {
  const conflicts: ConflictRule[] = [];
  const normalizedIngredients = ingredients.map(i => i.toLowerCase());

  // Check for duplicate active groups
  const groupCounts: Record<string, string[]> = {};
  
  normalizedIngredients.forEach(ing => {
    Object.entries(activeGroups).forEach(([group, members]) => {
      if (members.some(m => m.toLowerCase() === ing)) {
        if (!groupCounts[group]) groupCounts[group] = [];
        groupCounts[group].push(ing);
      }
    });
  });

  Object.entries(groupCounts).forEach(([group, items]) => {
    if (items.length > 1) {
      conflicts.push({
        type: "duplicate",
        severity: "warning",
        message: `Trùng nhóm hoạt chất ${group}: ${items.join(", ")}. Có thể gây dư thừa.`
      });
    }
  });

  // Check for acid overlap
  const acids = normalizedIngredients.filter(ing => 
    ing.includes("acid") && !ing.includes("hyaluronic")
  );
  
  if (acids.length > 1) {
    conflicts.push({
      type: "acid-overlap",
      severity: "danger",
      message: `Chồng acid: ${acids.join(", ")}. Nguy cơ kích ứng cao! Tách riêng buổi sáng/tối.`
    });
  }

  // Check for incompatible combinations
  const hasRetinol = normalizedIngredients.some(i => i.includes("retinol"));
  const hasVitaminC = normalizedIngredients.some(i => i.includes("vitamin c") || i.includes("ascorbic"));
  const hasBHA = normalizedIngredients.some(i => i.includes("salicylic"));
  const hasAHA = normalizedIngredients.some(i => i.includes("glycolic") || i.includes("lactic"));
  const hasBP = normalizedIngredients.some(i => i.includes("benzoyl peroxide"));

  if (hasRetinol && (hasAHA || hasBHA)) {
    conflicts.push({
      type: "incompatible",
      severity: "danger",
      message: "Retinol + AHA/BHA: Nguy cơ kích ứng rất cao. Dùng riêng các đêm khác nhau."
    });
  }

  if (hasRetinol && hasVitaminC) {
    conflicts.push({
      type: "incompatible",
      severity: "warning",
      message: "Retinol + Vitamin C: Nên dùng riêng (Vitamin C buổi sáng, Retinol buổi tối)."
    });
  }

  if (hasBP && hasRetinol) {
    conflicts.push({
      type: "incompatible",
      severity: "danger",
      message: "Benzoyl Peroxide + Retinol: Làm mất hiệu quả lẫn nhau. Dùng riêng."
    });
  }

  if ((hasAHA || hasBHA) && hasVitaminC) {
    conflicts.push({
      type: "incompatible",
      severity: "warning",
      message: "AHA/BHA + Vitamin C: Có thể gây kích ứng. Cân nhắc dùng riêng."
    });
  }

  return conflicts;
};

export interface AlternativeIngredient {
  name: string;
  reason: string;
  sameGroup: string;
}

export const suggestAlternatives = (ingredient: string): AlternativeIngredient[] => {
  const alternatives: AlternativeIngredient[] = [];
  const normalizedIng = ingredient.toLowerCase();

  // Find the group of the ingredient
  let foundGroup = "";
  Object.entries(activeGroups).forEach(([group, members]) => {
    if (members.some(m => m.toLowerCase() === normalizedIng)) {
      foundGroup = group;
    }
  });

  if (!foundGroup) return alternatives;

  // Suggest alternatives from the same group
  const members = activeGroups[foundGroup as keyof typeof activeGroups];
  
  if (foundGroup === "Retinoid") {
    if (normalizedIng.includes("retinol")) {
      alternatives.push({
        name: "Retinaldehyde",
        reason: "Ít kích ứng hơn Retinol, hiệu quả tương đương",
        sameGroup: foundGroup
      });
      alternatives.push({
        name: "Adapalene",
        reason: "Retinoid theo toa, ổn định hơn, ít kích ứng",
        sameGroup: foundGroup
      });
    }
  }

  if (foundGroup === "AHA") {
    if (normalizedIng.includes("glycolic")) {
      alternatives.push({
        name: "Lactic Acid",
        reason: "Nhẹ nhàng hơn, phù hợp da nhạy cảm",
        sameGroup: foundGroup
      });
      alternatives.push({
        name: "Mandelic Acid",
        reason: "Phân tử lớn, thẩm thấu chậm, ít kích ứng",
        sameGroup: foundGroup
      });
    }
  }

  if (foundGroup === "Vitamin C") {
    if (normalizedIng.includes("ascorbic")) {
      alternatives.push({
        name: "Ascorbyl Glucoside",
        reason: "Dạng ổn định hơn, ít kích ứng, dễ bảo quản",
        sameGroup: foundGroup
      });
      alternatives.push({
        name: "Tetrahexyldecyl Ascorbate",
        reason: "Hòa tan trong dầu, ổn định, thẩm thấu tốt",
        sameGroup: foundGroup
      });
    }
  }

  if (foundGroup === "Brightening") {
    alternatives.push({
      name: "Arbutin",
      reason: "Làm sáng nhẹ nhàng, ít kích ứng",
      sameGroup: foundGroup
    });
    alternatives.push({
      name: "Kojic Acid",
      reason: "Ức chế melanin, mờ thâm hiệu quả",
      sameGroup: foundGroup
    });
  }

  return alternatives;
};
