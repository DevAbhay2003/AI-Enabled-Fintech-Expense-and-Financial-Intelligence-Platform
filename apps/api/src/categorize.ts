import type { PrismaClient } from "@prisma/client";

interface CategoryRule {
  keywords: string[];
  category: string;
}

const KEYWORD_RULES: CategoryRule[] = [
  { keywords: ["uber", "ola", "lyft", "metro", "fuel", "petrol", "diesel", "flight", "irctc", "train", "cab"], category: "Transport" },
  { keywords: ["zomato", "swiggy", "cafe", "coffee", "latte", "restaurant", "starbucks", "mcdonald", "pizza", "dinner", "lunch", "grocery", "bigbasket", "blinkit"], category: "Food" },
  { keywords: ["amazon", "flipkart", "myntra", "mall", "store", "shopping", "ikea"], category: "Shopping" },
  { keywords: ["rent", "mortgage", "lease", "maintenance", "society"], category: "Housing" },
  { keywords: ["electricity", "water", "internet", "wifi", "airtel", "jio", "broadband", "gas", "utility"], category: "Utilities" },
  { keywords: ["pharmacy", "apollo", "hospital", "doctor", "clinic", "gym", "fitness"], category: "Health" },
  { keywords: ["netflix", "spotify", "prime", "movie", "cinema", "bookmyshow", "steam"], category: "Entertainment" },
  { keywords: ["salary", "payroll", "dividend", "interest", "refund", "freelance", "bonus"], category: "Salary" },
];

// Lightweight token-weight ML fallback stub for ambiguous descriptions
const ML_TOKEN_WEIGHTS: Record<string, Record<string, number>> = {
  Food: { meal: 0.8, snack: 0.7, bakery: 0.85, tea: 0.75, food: 0.9, dining: 0.85 },
  Transport: { parking: 0.8, toll: 0.85, transit: 0.8, ride: 0.75, auto: 0.7 },
  Utilities: { bill: 0.65, recharge: 0.8, mobile: 0.7, power: 0.75 },
  Entertainment: { subscription: 0.7, game: 0.75, concert: 0.85 },
  Shopping: { order: 0.6, apparel: 0.8, electronics: 0.75 },
};

/**
 * Suggests a category name for a transaction description using deterministic
 * keyword rules followed by a token-scoring ML fallback stub.
 */
export function suggestCategory(description?: string | null): string | null {
  const normalized = (description || "").toLowerCase().trim();
  if (!normalized) return null;

  for (const rule of KEYWORD_RULES) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return rule.category;
    }
  }

  // ML fallback stub: score tokens against lightweight bag-of-words priors
  const tokens = normalized.split(/[^a-z0-9]+/).filter(Boolean);
  let bestCat: string | null = null;
  let bestScore = 0.5; // confidence threshold

  for (const [category, weights] of Object.entries(ML_TOKEN_WEIGHTS)) {
    let score = 0;
    for (const token of tokens) {
      if (weights[token]) score += weights[token];
    }
    if (score > bestScore) {
      bestScore = score;
      bestCat = category;
    }
  }

  return bestCat;
}

/**
 * Resolves a categoryId for a user's transaction by matching an auto-suggested
 * category name against the user's configured categories.
 */
export async function autoAssignCategoryId(
  prismaClient: Pick<PrismaClient, "category">,
  userId: string,
  description?: string | null,
  explicitCategoryId?: string | null
): Promise<string | null> {
  if (explicitCategoryId) return explicitCategoryId;

  const suggested = suggestCategory(description);
  if (!suggested) return null;

  const match = await prismaClient.category.findFirst({
    where: {
      userId,
      name: { equals: suggested, mode: "insensitive" },
    },
    select: { id: true },
  });

  return match?.id ?? null;
}
