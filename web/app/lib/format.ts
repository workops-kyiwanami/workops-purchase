export const taxCategories = ["STANDARD", "REDUCED", "EXEMPT"] as const;
export const orderStatuses = ["DRAFT", "ORDERED", "COMPLETED", "CANCELLED"] as const;

export const orderStatusLabels: Record<string, string> = {
  DRAFT: "作成中",
  ORDERED: "発注済",
  COMPLETED: "完了",
  CANCELLED: "取消",
};

export const taxCategoryLabels: Record<string, string> = {
  STANDARD: "10%",
  REDUCED: "8%（軽減）",
  EXEMPT: "非課税",
};

export function yen(amount: number | null | undefined): string {
  return amount == null ? "—" : `${amount.toLocaleString("ja-JP")}円`;
}

export function date(value: string | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(value),
  );
}

export function dateTime(value: string | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function today(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date());
}
