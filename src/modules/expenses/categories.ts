import type { IconName } from "@/components/icons";

export const EXPENSE_CATEGORIES = [
  { value: "materials", label: "Materials", icon: "briefcase" },
  { value: "tools", label: "Tools and equipment", icon: "zap" },
  { value: "vehicle", label: "Vehicle and fuel", icon: "mapPin" },
  { value: "travel", label: "Travel and parking", icon: "flag" },
  { value: "phone", label: "Phone and internet", icon: "smartphone" },
  { value: "software", label: "Software and subscriptions", icon: "globe" },
  { value: "office", label: "Office and supplies", icon: "building" },
  { value: "insurance", label: "Insurance", icon: "shield" },
  { value: "marketing", label: "Marketing", icon: "sparkles" },
  { value: "other", label: "Other", icon: "receipt" },
] as const satisfies ReadonlyArray<{ value: string; label: string; icon: IconName }>;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]["value"];

export const CATEGORY_VALUES = EXPENSE_CATEGORIES.map((c) => c.value) as [ExpenseCategory, ...ExpenseCategory[]];

export function categoryMeta(value: string) {
  return EXPENSE_CATEGORIES.find((c) => c.value === value) ?? EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
}

/** Receipt photos: a data URL of at most this many characters (the database's limit). */
export const RECEIPT_MAX_LENGTH = 400000;
