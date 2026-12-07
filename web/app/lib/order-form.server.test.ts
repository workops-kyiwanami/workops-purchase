import { describe, expect, it } from "vitest";
import { parseOrderForm, validateOrderForm } from "./order-form.server";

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
        ["quoteAmount", "1,650"],
        ["lineRequestId", "10"],
        ["lineItemName", " ノートPC "],
        ["lineQuantity", "2"],
        ["lineUnitPrice", "750"],
        ["lineTaxCategory", "REDUCED"],
        ["lineRequestId", "11"],
        ["lineItemName", "マウス"],
        ["lineQuantity", "1"],
        ["lineUnitPrice", "150"],
        ["lineTaxCategory", "UNKNOWN"],
      ]),
    );
    expect(values.quoteAmount).toBe(1650);
    expect(values.lines).toEqual([
      { arrangementRequestId: "10", itemName: "ノートPC", quantity: 2, unitPrice: 750, taxCategory: "REDUCED" },
      { arrangementRequestId: "11", itemName: "マウス", quantity: 1, unitPrice: 150, taxCategory: "STANDARD" },
    ]);
    expect(validateOrderForm(values)).toBeNull();
  });

  it("数量が整数でなければ止める", () => {
    const values = parseOrderForm(
      form([
        ["supplierId", "3"],
        ["lineRequestId", "10"],
        ["lineItemName", "ノートPC"],
        ["lineQuantity", "1.5"],
        ["lineUnitPrice", "100"],
        ["lineTaxCategory", "STANDARD"],
      ]),
    );
    expect(validateOrderForm(values)).toBe("数量は1以上の整数で入力してください。");
  });
});
