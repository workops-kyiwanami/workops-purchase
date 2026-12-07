import { Form, Link } from "react-router";
import { buttonClass, Card, cellClass, ErrorMessage, numberCellClass, PageHeader, Table } from "~/components/ui";
import { graphql } from "~/gql";
import { apiClient, mutate } from "~/lib/api.server";
import { date } from "~/lib/format";
import type { Route } from "./+types/inspections";

// P-06 検収。入荷した品物をまとめて検収し、資産の候補として WorkOps に送る。
const InspectableReceiptsQuery = graphql(`
  query InspectableReceipts {
    inspectableReceipts {
      id
      purchaseOrderId
      supplierName
      requestTitle
      itemName
      quantity
      receivedOn
    }
  }
`);

const InspectReceiptsMutation = graphql(`
  mutation InspectReceipts($ids: [ID!]!) {
    inspectReceipts(receiptIds: $ids) {
      id
    }
  }
`);

export async function loader({ context }: Route.LoaderArgs) {
  return apiClient(context).request(InspectableReceiptsQuery);
}

export async function action({ request, context }: Route.ActionArgs) {
  const ids = (await request.formData()).getAll("receiptId").map(String);
  if (ids.length === 0) return { ok: false as const, error: "検収する入荷を選んでください。" };
  const result = await mutate(() => apiClient(context).request(InspectReceiptsMutation, { ids }));
  return result.ok ? { ok: true as const, count: result.data.inspectReceipts.length } : result;
}

export default function Inspections({ loaderData, actionData }: Route.ComponentProps) {
  const receipts = loaderData.inspectableReceipts;
  return (
    <>
      <PageHeader title="検収" description="検収した品物は、WorkOps の「受け入れ待ち」に資産の候補として届きます。" />
      <ErrorMessage message={actionData && !actionData.ok ? actionData.error : null} />
      {actionData?.ok && (
        <p role="status" className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {actionData.count}件を検収し、WorkOps に送りました。
        </p>
      )}
      <Card>
        <Form method="post">
          <Table head={["", "入荷日", "発注", "仕入先", "申請", "品目", "数量"]} empty={receipts.length ? undefined : "検収できる入荷はありません。"}>
            {receipts.map((receipt) => (
              <tr key={receipt.id}>
                <td className={cellClass}>
                  <label>
                    <span className="sr-only">{receipt.itemName}を選ぶ</span>
                    <input type="checkbox" name="receiptId" value={receipt.id} className="size-4 accent-brand-600" />
                  </label>
                </td>
                <td className={cellClass}>{date(receipt.receivedOn)}</td>
                <td className={cellClass}>
                  <Link to={`/orders/${receipt.purchaseOrderId}`} className="text-brand-700 underline">
                    {receipt.purchaseOrderId}
                  </Link>
                </td>
                <td className={cellClass}>{receipt.supplierName}</td>
                <td className={cellClass}>{receipt.requestTitle}</td>
                <td className={cellClass}>{receipt.itemName}</td>
                <td className={numberCellClass}>{receipt.quantity}</td>
              </tr>
            ))}
          </Table>
          {receipts.length > 0 && (
            <button type="submit" className={`${buttonClass("primary")} mt-4`}>
              選んだ入荷を検収する
            </button>
          )}
        </Form>
      </Card>
    </>
  );
}
