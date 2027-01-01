export type IngredientCategory = 'active' | 'moisturizer' | 'emollient' | 'humectant' | 'preservative' | 'fragrance';
export type SensitivityRisk = 'low' | 'medium' | 'high';
export type ActiveGroup = 'AHA' | 'BHA' | 'PHA' | 'Retinoid' | 'Vitamin C' | 'Niacinamide' | 'Peptide';

export interface Ingredient {
  id: string;
  name: string;
  aliases: string[];
  category: IngredientCategory;
  activeGroup?: ActiveGroup;
  function: string[];
  safetyRating: 1 | 2 | 3 | 4 | 5;
  sensitivityRisk: SensitivityRisk;
  phLevel?: number;
  conflictsWith?: string[];
  mustSeparateFrom?: string[];
  description: string;
}

export const ingredientDatabase: Ingredient[] = [
  // AHAs
  {
    id: 'glycolic-acid',
    name: 'Glycolic Acid',
    aliases: ['Hydroxyacetic Acid'],
    category: 'active',
    activeGroup: 'AHA',
    function: ['Exfoliation', 'Brightening', 'Anti-aging'],
    safetyRating: 3,
    sensitivityRisk: 'medium',
    phLevel: 3.5,
    conflictsWith: ['retinol', 'tretinoin'],
    mustSeparateFrom: ['vitamin-c', 'benzoyl-peroxide'],
    description: 'Smallest AHA molecule, penetrates deeply for exfoliation',
  },
  {
    id: 'lactic-acid',
    name: 'Lactic Acid',
    aliases: [],
    category: 'active',
    activeGroup: 'AHA',
    function: ['Exfoliation', 'Hydration', 'Brightening'],
    safetyRating: 2,
    sensitivityRisk: 'low',
    phLevel: 3.8,
    conflictsWith: ['retinol'],
    mustSeparateFrom: ['vitamin-c'],
    description: 'Gentle AHA, suitable for sensitive skin',
  },
  {
    id: 'mandelic-acid',
    name: 'Mandelic Acid',
    aliases: [],
    category: 'active',
    activeGroup: 'AHA',
    function: ['Exfoliation', 'Acne', 'Brightening'],
    safetyRating: 2,
    sensitivityRisk: 'low',
    phLevel: 3.5,
    description: 'Largest AHA molecule, gentlest option',
  },

  // BHAs
  {
    id: 'salicylic-acid',
    name: 'Salicylic Acid',
    aliases: ['BHA', 'Beta Hydroxy Acid'],
    category: 'active',
    activeGroup: 'BHA',
    function: ['Exfoliation', 'Acne', 'Pore clearing'],
    safetyRating: 3,
    sensitivityRisk: 'medium',
    phLevel: 3.5,
    conflictsWith: ['retinol', 'glycolic-acid'],
    mustSeparateFrom: ['vitamin-c', 'benzoyl-peroxide'],
    description: 'Oil-soluble exfoliant, penetrates pores',
  },

  // PHAs
  {
    id: 'gluconolactone',
    name: 'Gluconolactone',
    aliases: [],
    category: 'active',
    activeGroup: 'PHA',
    function: ['Exfoliation', 'Hydration', 'Antioxidant'],
    safetyRating: 1,
    sensitivityRisk: 'low',
    description: 'Gentle exfoliant, suitable for sensitive skin',
  },

  // Retinoids
  {
    id: 'retinol',
    name: 'Retinol',
    aliases: ['Vitamin A'],
    category: 'active',
    activeGroup: 'Retinoid',
    function: ['Anti-aging', 'Acne', 'Cell turnover'],
    safetyRating: 4,
    sensitivityRisk: 'high',
    conflictsWith: ['glycolic-acid', 'salicylic-acid', 'vitamin-c', 'benzoyl-peroxide'],
    mustSeparateFrom: ['aha', 'bha'],
    description: 'Powerful anti-aging ingredient, use PM only',
  },
  {
    id: 'tretinoin',
    name: 'Tretinoin',
    aliases: ['Retin-A', 'All-trans Retinoic Acid'],
    category: 'active',
    activeGroup: 'Retinoid',
    function: ['Anti-aging', 'Acne', 'Cell turnover'],
    safetyRating: 5,
    sensitivityRisk: 'high',
    conflictsWith: ['glycolic-acid', 'salicylic-acid', 'vitamin-c', 'benzoyl-peroxide'],
    description: 'Prescription-strength retinoid, highly effective',
  },
  {
    id: 'adapalene',
    name: 'Adapalene',
    aliases: ['Differin'],
    category: 'active',
    activeGroup: 'Retinoid',
    function: ['Acne', 'Anti-aging'],
    safetyRating: 4,
    sensitivityRisk: 'medium',
    conflictsWith: ['aha', 'bha'],
    description: 'Retinoid specifically for acne',
  },

  // Vitamin C
  {
    id: 'vitamin-c',
    name: 'L-Ascorbic Acid',
    aliases: ['Vitamin C', 'Ascorbic Acid'],
    category: 'active',
    activeGroup: 'Vitamin C',
    function: ['Brightening', 'Antioxidant', 'Anti-aging'],
    safetyRating: 3,
    sensitivityRisk: 'medium',
    phLevel: 3.5,
    conflictsWith: ['retinol', 'niacinamide'],
    mustSeparateFrom: ['aha', 'bha'],
    description: 'Potent antioxidant and brightening agent',
  },
  {
    id: 'magnesium-ascorbyl-phosphate',
    name: 'Magnesium Ascorbyl Phosphate',
    aliases: ['MAP', 'Vitamin C derivative'],
    category: 'active',
    activeGroup: 'Vitamin C',
    function: ['Brightening', 'Antioxidant'],
    safetyRating: 2,
    sensitivityRisk: 'low',
    description: 'Stable, gentle vitamin C derivative',
  },

  // Niacinamide
  {
    id: 'niacinamide',
    name: 'Niacinamide',
    aliases: ['Vitamin B3', 'Nicotinamide'],
    category: 'active',
    activeGroup: 'Niacinamide',
    function: ['Brightening', 'Pore minimizing', 'Oil control', 'Barrier repair'],
    safetyRating: 1,
    sensitivityRisk: 'low',
    conflictsWith: ['vitamin-c'],
    description: 'Multi-functional ingredient, suitable for most skin types',
  },

  // Other Actives
  {
    id: 'benzoyl-peroxide',
    name: 'Benzoyl Peroxide',
    aliases: ['BP'],
    category: 'active',
    function: ['Acne', 'Antibacterial'],
    safetyRating: 3,
    sensitivityRisk: 'medium',
    conflictsWith: ['retinol', 'vitamin-c'],
    description: 'Kills acne-causing bacteria',
  },
  {
    id: 'azelaic-acid',
    name: 'Azelaic Acid',
    aliases: [],
    category: 'active',
    function: ['Acne', 'Brightening', 'Rosacea'],
    safetyRating: 2,
    sensitivityRisk: 'low',
    description: 'Multi-purpose ingredient for acne and pigmentation',
  },

  // Moisturizers
  {
    id: 'hyaluronic-acid',
    name: 'Hyaluronic Acid',
    aliases: ['HA', 'Sodium Hyaluronate'],
    category: 'humectant',
    function: ['Hydration'],
    safetyRating: 1,
    sensitivityRisk: 'low',
    description: 'Holds 1000x its weight in water',
  },
  {
    id: 'glycerin',
    name: 'Glycerin',
    aliases: ['Glycerol'],
    category: 'humectant',
    function: ['Hydration'],
    safetyRating: 1,
    sensitivityRisk: 'low',
    description: 'Common humectant, draws moisture to skin',
  },
  {
    id: 'ceramides',
    name: 'Ceramides',
    aliases: ['Ceramide NP', 'Ceramide AP'],
    category: 'emollient',
    function: ['Barrier repair', 'Hydration'],
    safetyRating: 1,
    sensitivityRisk: 'low',
    description: 'Essential lipids for skin barrier',
  },
  {
    id: 'squalane',
    name: 'Squalane',
    aliases: [],
    category: 'emollient',
    function: ['Moisturization', 'Softening'],
    safetyRating: 1,
    sensitivityRisk: 'low',
    description: 'Lightweight, non-comedogenic oil',
  },
];

export const activeIngredientGroups = {
  AHA: ['glycolic-acid', 'lactic-acid', 'mandelic-acid'],
  BHA: ['salicylic-acid'],
  PHA: ['gluconolactone'],
  Retinoid: ['retinol', 'tretinoin', 'adapalene'],
  'Vitamin C': ['vitamin-c', 'magnesium-ascorbyl-phosphate'],
  Niacinamide: ['niacinamide'],
};

export function findIngredient(name: string): Ingredient | undefined {
  const normalized = name.toLowerCase().trim();
  return ingredientDatabase.find(
    (ing) =>
      ing.name.toLowerCase() === normalized ||
      ing.aliases.some((alias) => alias.toLowerCase() === normalized)
  );
}

export function detectConflicts(ingredientIds: string[]): {
  type: 'duplicate' | 'conflict' | 'separation';
  severity: 'info' | 'warning' | 'danger';
  message: string;
  ingredients: string[];
}[] {
  const conflicts: any[] = [];
  const ingredients = ingredientIds.map((id) =>
    ingredientDatabase.find((ing) => ing.id === id)
  ).filter(Boolean) as Ingredient[];

  // Check for duplicate active groups
  const activeGroupCounts: Record<string, number> = {};
  ingredients.forEach((ing) => {
    if (ing.activeGroup) {
      activeGroupCounts[ing.activeGroup] = (activeGroupCounts[ing.activeGroup] || 0) + 1;
    }
  });

  Object.entries(activeGroupCounts).forEach(([group, count]) => {
    if (count > 1) {
      conflicts.push({
        type: 'duplicate',
        severity: 'warning',
        message: `Multiple ${group} products detected. Using multiple ${group}s can cause irritation.`,
        ingredients: ingredients.filter((i) => i.activeGroup === group).map((i) => i.name),
      });
    }
  });

  // Check for direct conflicts
  ingredients.forEach((ing1) => {
    ing1.conflictsWith?.forEach((conflictId) => {
      const ing2 = ingredients.find((i) => i.id === conflictId);
      if (ing2) {
        conflicts.push({
          type: 'conflict',
          severity: 'danger',
          message: `${ing1.name} and ${ing2.name} should not be used together`,
          ingredients: [ing1.name, ing2.name],
        });
      }
    });
  });

  // Check for ingredients needing separation
  ingredients.forEach((ing1) => {
    ing1.mustSeparateFrom?.forEach((separateId) => {
      const ing2 = ingredients.find((i) => i.id === separateId);
      if (ing2) {
        conflicts.push({
          type: 'separation',
          severity: 'info',
          message: `${ing1.name} and ${ing2.name} should be used at different times (AM/PM)`,
          ingredients: [ing1.name, ing2.name],
        });
      }
    });
  });

  return conflicts;
}
