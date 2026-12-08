import { useState } from "react";
import { Form, Link } from "react-router";
import { buttonClass, Card, ErrorMessage, Field, inputClass } from "~/components/ui";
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
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="仕入先">
            <select name="supplierId" required defaultValue={defaultSupplierId ?? ""} className={inputClass}>
              <option value="" disabled>
                選んでください
              </option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="採用した見積の金額（円）">
            <input name="quoteAmount" type="number" min={0} step={1} defaultValue={defaultQuoteAmount ?? ""} className={inputClass} />
          </Field>
          <Field label="見積書" hint={mode === "edit" ? "選ぶと見積書を差し替えます。" : undefined}>
            <input type="file" name="quoteFile" accept=".pdf,image/*" className="block w-full text-sm" />
          </Field>
        </div>
      </Card>

      <Card title="明細" actions={<button type="button" onClick={addLine} className={buttonClass("secondary")}>行を足す</button>}>
        <div className="space-y-3">
          {lines.map((line, index) => (
            <fieldset key={index} className="grid gap-3 rounded-md border border-border p-3 md:grid-cols-[2fr_2fr_1fr_1fr_1fr_auto]">
              <legend className="sr-only">明細 {index + 1}</legend>
              <Field label="申請">
                <select name="lineRequestId" value={line.arrangementRequestId} onChange={(event) => update(index, { arrangementRequestId: event.target.value })} className={inputClass}>
                  {requests.map((request) => (
                    <option key={request.id} value={request.id}>
                      {request.requestId}：{request.title}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="品目">
                <input name="lineItemName" required value={line.itemName} onChange={(event) => update(index, { itemName: event.target.value })} className={inputClass} />
              </Field>
              <Field label="数量">
                <input name="lineQuantity" type="number" min={1} step={1} required value={line.quantity} onChange={(event) => update(index, { quantity: event.target.value })} className={inputClass} />
              </Field>
              <Field label="単価（円）">
                <input name="lineUnitPrice" type="number" min={0} step={1} required value={line.unitPrice} onChange={(event) => update(index, { unitPrice: event.target.value })} className={inputClass} />
              </Field>
              <Field label="税区分">
                <select name="lineTaxCategory" value={line.taxCategory} onChange={(event) => update(index, { taxCategory: event.target.value as TaxCategory })} className={inputClass}>
                  {taxCategories.map((category) => (
                    <option key={category} value={category}>
                      {taxCategoryLabels[category]}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="flex items-end">
                <button
                  type="button"
                  disabled={lines.length === 1}
                  onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))}
                  className={buttonClass("danger")}
                >
                  削除
                </button>
              </div>
            </fieldset>
          ))}
        </div>
        <dl className="mt-4 space-y-1 text-right text-sm">
          {subtotals
            .filter((row) => row.subtotal > 0)
            .map((row) => (
              <div key={row.category}>
                <dt className="inline text-muted-foreground">{taxCategoryLabels[row.category]} 対象 </dt>
                <dd className="inline tabular-nums">
                  {yen(row.subtotal)}　消費税 {yen(row.tax)}
                </dd>
              </div>
            ))}
          <div className="text-base font-semibold">
            <dt className="inline">合計（税込） </dt>
            <dd className="inline tabular-nums">{yen(total)}</dd>
          </div>
        </dl>
      </Card>

      {mode === "edit" && (
        <Card title="変更の理由">
          <Field label="理由" hint="版として記録します。">
            <input name="reason" required className={inputClass} />
          </Field>
        </Card>
      )}

      <div className="flex gap-2">
        <button type="submit" className={buttonClass("primary")}>
          {mode === "create" ? "作成する" : "変更を保存する"}
        </button>
        <Link to={cancelTo} className={buttonClass("secondary")}>
          キャンセル
        </Link>
      </div>
    </Form>
  );
}
