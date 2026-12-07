import type { RouterContextProvider } from "react-router";
import type { PurchaseOrderLineInput, TaxCategory } from "~/gql/graphql";
import { taxCategories } from "./format";
import { apiFetch } from "./api.server";

export interface OrderFormValues {
  supplierId: string;
  quoteAmount: number | null;
  lines: PurchaseOrderLineInput[];
  reason: string;
  quoteFile: File | null;
}

function toInteger(value: FormDataEntryValue | null): number {
  const number = Number(String(value ?? "").replaceAll(",", ""));
  return Number.isInteger(number) ? number : Number.NaN;
}

/** 発注の作成・編集フォーム（P-03）を読み取る。明細は同じ名前の入力を行ごとに並べる。 */
export function parseOrderForm(formData: FormData): OrderFormValues {
  const requestIds = formData.getAll("lineRequestId");
  const itemNames = formData.getAll("lineItemName");
  const quantities = formData.getAll("lineQuantity");
  const unitPrices = formData.getAll("lineUnitPrice");
  const taxes = formData.getAll("lineTaxCategory");
  const lines = requestIds.map((requestId, index) => ({
    arrangementRequestId: String(requestId),
    itemName: String(itemNames[index] ?? "").trim(),
    quantity: toInteger(quantities[index]),
    unitPrice: toInteger(unitPrices[index]),
    taxCategory: ((taxCategories as readonly string[]).includes(String(taxes[index])) ? String(taxes[index]) : "STANDARD") as TaxCategory,
  }));
  const quote = String(formData.get("quoteAmount") ?? "").trim();
  const file = formData.get("quoteFile");
  return {
    supplierId: String(formData.get("supplierId") ?? ""),
    quoteAmount: quote ? toInteger(quote) : null,
    lines,
    reason: String(formData.get("reason") ?? "").trim(),
    quoteFile: file instanceof File && file.size > 0 ? file : null,
  };
}

export function validateOrderForm(values: OrderFormValues): string | null {
  if (!values.supplierId) return "仕入先を選んでください。";
  if (values.lines.length === 0) return "明細を1行以上入力してください。";
  for (const line of values.lines) {
    if (!line.itemName) return "品目を入力してください。";
    if (!(line.quantity > 0)) return "数量は1以上の整数で入力してください。";
    if (!(line.unitPrice >= 0)) return "単価は0以上の整数で入力してください。";
  }
  if (values.quoteAmount !== null && !(values.quoteAmount >= 0)) return "見積金額は0以上の整数で入力してください。";
  return null;
}

/** 採用した見積の見積書を、購買 API に送る。 */
export async function uploadQuoteFile(context: Readonly<RouterContextProvider>, orderId: string, file: File): Promise<string | null> {
  const body = new FormData();
  body.append("file", file, file.name);
  const response = await apiFetch(context, `/purchase_orders/${encodeURIComponent(orderId)}/quote_file`, { method: "PUT", body });
  if (response.ok) return null;
  const json = (await response.json().catch(() => null)) as { error?: string } | null;
  return json?.error ?? "見積書を保存できませんでした。";
}
