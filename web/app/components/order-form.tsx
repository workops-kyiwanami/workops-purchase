import { useState } from "react";
import { Form, Link } from "react-router";
import { buttonClass, Card, ErrorMessage, Field, fileInputClass, FormFooter, inputClass, smallButtonClass, requiredChipClass } from "~/components/ui";
import type { TaxCategory } from "~/gql/graphql";
import { taxCategories, taxCategoryLabels, yen } from "~/lib/format";

export interface RequestOption {
  id: string;
  title: string;
  requestId: string;
}

export interface LineValue {
  arrangementRequestId: string;
  itemName: string;
  quantity: number | string;
  unitPrice: number | string;
  taxCategory: TaxCategory;
}

interface Props {
  mode: "create" | "edit";
  suppliers: { id: string; name: string }[];
  requests: RequestOption[];
  defaultSupplierId?: string;
  defaultQuoteAmount?: number | null;
  defaultLines: LineValue[];
  error?: string | null;
  cancelTo: string;
}

const taxRates: Record<TaxCategory, number> = { STANDARD: 10, REDUCED: 8, EXEMPT: 0 };

function amount(line: LineValue): number {
  const quantity = Number(line.quantity);
  const unitPrice = Number(line.unitPrice);
  return Number.isFinite(quantity * unitPrice) ? quantity * unitPrice : 0;
}

/** 発注の作成・編集（P-03）。明細は行を足し引きでき、税率別の合計をその場で見せる。 */
export function OrderForm({ mode, suppliers, requests, defaultSupplierId, defaultQuoteAmount, defaultLines, error, cancelTo }: Props) {
  const [lines, setLines] = useState<LineValue[]>(defaultLines);
  const update = (index: number, patch: Partial<LineValue>) =>
    setLines((current) => current.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)));
  const addLine = () =>
    setLines((current) => [
      ...current,
      { arrangementRequestId: requests[0].id, itemName: "", quantity: 1, unitPrice: 0, taxCategory: "STANDARD" },
    ]);

  const subtotals = taxCategories.map((category) => {
    const subtotal = lines.filter((line) => line.taxCategory === category).reduce((sum, line) => sum + amount(line), 0);
    return { category, subtotal, tax: Math.floor((subtotal * taxRates[category]) / 100) };
  });
  const total = subtotals.reduce((sum, row) => sum + row.subtotal + row.tax, 0);

  return (
    <Form method="post" encType="multipart/form-data">
      <ErrorMessage message={error} />
      <Card title="仕入先と見積">
        {/* フォームは1列に並べる（デザインシステムの TextField：最大488pxの1列） */}
        <div className="space-y-4">
          <Field label="仕入先" required>
            <select name="supplierId" required defaultValue={defaultSupplierId ?? ""} className={inputClass}>
              <option value="" disabled>
                選択してください
              </option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="見積金額（円）">
            <input name="quoteAmount" type="number" min={0} step={1} defaultValue={defaultQuoteAmount ?? ""} className={`${inputClass} font-num`} />
          </Field>
          <Field label="見積書">
            <input type="file" name="quoteFile" accept=".pdf,image/*" className={fileInputClass} />
          </Field>
        </div>
      </Card>

      {/* 明細は行を足して入れる例外のフォームなので、1行に1明細の表にする。 */}
      <Card title="明細" actions={<button type="button" onClick={addLine} className={smallButtonClass("secondary")}>行を追加</button>}>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-caption text-muted-foreground">
              <th scope="col" className="pr-2 pb-1 font-normal">申請</th>
              <th scope="col" className="pr-2 pb-1 font-normal">品目<span className={requiredChipClass}>必須</span></th>
              <th scope="col" className="w-24 pr-2 pb-1 font-normal">数量<span className={requiredChipClass}>必須</span></th>
              <th scope="col" className="w-32 pr-2 pb-1 font-normal">単価（円）<span className={requiredChipClass}>必須</span></th>
              <th scope="col" className="w-28 pr-2 pb-1 font-normal">税率</th>
              <th scope="col" className="pb-1" />
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => (
              <tr key={index}>
                <td className="py-1 pr-2 align-top">
                  <label>
                    <span className="sr-only">申請</span>
                    <select name="lineRequestId" value={line.arrangementRequestId} onChange={(event) => update(index, { arrangementRequestId: event.target.value })} className={inputClass}>
                      {requests.map((request) => (
                        <option key={request.id} value={request.id}>
                          {request.title}（申請 {request.requestId}）
                        </option>
                      ))}
                    </select>
                  </label>
                </td>
                <td className="py-1 pr-2 align-top">
                  <label>
                    <span className="sr-only">品目</span>
                    <input name="lineItemName" required value={line.itemName} onChange={(event) => update(index, { itemName: event.target.value })} className={inputClass} />
                  </label>
                </td>
                <td className="py-1 pr-2 align-top">
                  <label>
                    <span className="sr-only">数量</span>
                    <input name="lineQuantity" type="number" min={1} step={1} required value={line.quantity} onChange={(event) => update(index, { quantity: event.target.value })} className={`${inputClass} font-num`} />
                  </label>
                </td>
                <td className="py-1 pr-2 align-top">
                  <label>
                    <span className="sr-only">単価（円）</span>
                    <input name="lineUnitPrice" type="number" min={0} step={1} required value={line.unitPrice} onChange={(event) => update(index, { unitPrice: event.target.value })} className={`${inputClass} font-num`} />
                  </label>
                </td>
                <td className="py-1 pr-2 align-top">
                  <label>
                    <span className="sr-only">税率</span>
                    <select name="lineTaxCategory" value={line.taxCategory} onChange={(event) => update(index, { taxCategory: event.target.value as TaxCategory })} className={inputClass}>
                      {taxCategories.map((category) => (
                        <option key={category} value={category}>
                          {taxCategoryLabels[category]}
                        </option>
                      ))}
                    </select>
                  </label>
                </td>
                <td className="py-1 align-middle">
                  {/* 明細は1行以上要るため、1行のときは削除を出さない */}
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))}
                      className={smallButtonClass("ghost")}
                    >
                      削除
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="mt-4 text-right text-sm text-muted-foreground">
          {subtotals
            .filter((row) => row.subtotal > 0)
            .map((row) => (
              <div key={row.category}>
                <dt className="inline">{taxCategoryLabels[row.category]} 対象 </dt>
                <dd className="inline font-num">
                  {yen(row.subtotal)}　消費税 {yen(row.tax)}
                </dd>
              </div>
            ))}
          <div className="font-bold text-foreground">
            <dt className="inline">合計（税込） </dt>
            <dd className="inline font-num">{yen(total)}</dd>
          </div>
        </dl>
      </Card>

      {mode === "edit" && (
        <Card title="変更の理由">
          <Field label="理由" required>
            <textarea name="reason" required rows={4} className={`${inputClass} h-auto py-2`} />
          </Field>
        </Card>
      )}

      <FormFooter>
        <Link to={cancelTo} className={buttonClass("secondary")}>
          やめる
        </Link>
        <button type="submit" className={buttonClass("primary")}>
          {mode === "create" ? "発注を作成" : "保存"}
        </button>
      </FormFooter>
    </Form>
  );
}
