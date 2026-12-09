import { Form, Link } from "react-router";
import { buttonClass, Card, cellClass, codeCellClass, Count, ErrorMessage, numberCellClass, PageHeader, Table, Toast } from "~/components/ui";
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
  if (ids.length === 0) return { ok: false as const, error: "検収する入荷を選択してください。" };
  const result = await mutate(() => apiClient(context).request(InspectReceiptsMutation, { ids }));
  return result.ok ? { ok: true as const, count: result.data.inspectReceipts.length } : result;
}

export default function Inspections({ loaderData, actionData }: Route.ComponentProps) {
  const receipts = loaderData.inspectableReceipts;
  return (
    <>
      <PageHeader
        title="検収"
        badges={<Count>{receipts.length}件</Count>}
        actions={
          receipts.length > 0 && (
            <button type="submit" form="inspection-form" className={buttonClass("primary")}>
              選んだ入荷を検収
            </button>
          )
        }
      />
      <ErrorMessage message={actionData && !actionData.ok ? actionData.error : null} />
      {/* 検収は確認を挟まず、結果と、次に WorkOps 側で起きることを通知で知らせる。 */}
      {actionData?.ok && (
        <Toast title={`入荷 ${actionData.count} 件を検収しました。`} />
      )}
      <Card>
        <Form id="inspection-form" method="post">
          {/* 何を検収するのかを先に見せるため、品目と数量を左に置く */}
          <Table head={["", "品目", "数量", "申請", "発注番号", "仕入先", "入荷日"]} numeric={[2, 6]} empty={receipts.length ? undefined : "検収できる入荷はありません。"}>
            {receipts.map((receipt) => (
              <tr key={receipt.id}>
                <td className={cellClass}>
                  <label>
                    <span className="sr-only">{receipt.itemName}を選ぶ</span>
                    <input type="checkbox" name="receiptId" value={receipt.id} className="size-4 accent-primary" />
                  </label>
                </td>
                <td className={cellClass}>{receipt.itemName}</td>
                <td className={numberCellClass}>{receipt.quantity}</td>
                <td className={cellClass}>{receipt.requestTitle}</td>
                <td className={codeCellClass}>
                  <Link to={`/orders/${receipt.purchaseOrderId}`}>{receipt.purchaseOrderId}</Link>
                </td>
                <td className={cellClass}>{receipt.supplierName}</td>
                <td className={numberCellClass}>{date(receipt.receivedOn)}</td>
              </tr>
            ))}
          </Table>
        </Form>
      </Card>
    </>
  );
}
