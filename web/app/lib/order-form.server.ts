import type { RouterContextProvider } from "react-router";
import type { PurchaseOrderLineInput, TaxCategory } from "~/gql/graphql";
import { apiFetch } from "./api.server";

export interface OrderFormValues {
  supplierId: string;
  quoteAmount: number | null;
  lines: PurchaseOrderLineInput[];
  reason: string;
  quoteFile: File | null;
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
    itemName: String(itemNames[index]).trim(),
    quantity: Number(quantities[index]),
    unitPrice: Number(unitPrices[index]),
    taxCategory: String(taxes[index]) as TaxCategory,
  }));
  const quote = String(formData.get("quoteAmount")).trim();
  const file = formData.get("quoteFile");
  return {
    supplierId: String(formData.get("supplierId")),
    // 見積金額は任意。空欄なら記録しない。
    quoteAmount: quote ? Number(quote) : null,
    lines,
    reason: String(formData.get("reason")).trim(),
    quoteFile: file instanceof File && file.size > 0 ? file : null,
  };
}

/** 採用した見積の見積書を、購買 API に送る。 */
export async function uploadQuoteFile(context: Readonly<RouterContextProvider>, orderId: string, file: File): Promise<string | null> {
  const body = new FormData();
  body.append("file", file, file.name);
  const response = await apiFetch(context, `/purchase_orders/${encodeURIComponent(orderId)}/quote_file`, { method: "PUT", body });
  if (response.ok) return null;
  const failure = (await response.json()) as { error: string };
  return failure.error;
}
