import { describe, expect, it } from "vitest";
import { parseOrderForm } from "./order-form.server";

function form(entries: [string, string][]): FormData {
  const data = new FormData();
  for (const [key, value] of entries) data.append(key, value);
  return data;
}

describe("発注フォーム（P-03）", () => {
  it("行ごとに並んだ入力を明細にする", () => {
    const values = parseOrderForm(
      form([
        ["supplierId", "3"],
        ["quoteAmount", "1650"],
        ["reason", ""],
        ["lineRequestId", "10"],
        ["lineItemName", " ノートPC "],
        ["lineQuantity", "2"],
        ["lineUnitPrice", "750"],
        ["lineTaxCategory", "REDUCED"],
        ["lineRequestId", "11"],
        ["lineItemName", "マウス"],
        ["lineQuantity", "1"],
        ["lineUnitPrice", "150"],
        ["lineTaxCategory", "STANDARD"],
      ]),
    );
    expect(values.quoteAmount).toBe(1650);
    expect(values.lines).toEqual([
      { arrangementRequestId: "10", itemName: "ノートPC", quantity: 2, unitPrice: 750, taxCategory: "REDUCED" },
      { arrangementRequestId: "11", itemName: "マウス", quantity: 1, unitPrice: 150, taxCategory: "STANDARD" },
    ]);
  });

  it("見積金額が空欄なら記録しない", () => {
    const values = parseOrderForm(form([["supplierId", "3"], ["quoteAmount", ""], ["reason", ""]]));
    expect(values.quoteAmount).toBeNull();
  });
});
