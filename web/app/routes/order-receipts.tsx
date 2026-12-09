import { Form, Link, redirect } from "react-router";
import { buttonClass, Card, cellClass, ErrorMessage, Field, FormFooter, inputClass, numberCellClass, PageHeader, Table } from "~/components/ui";
import { graphql } from "~/gql";
import { apiClient, mutate } from "~/lib/api.server";
import { today } from "~/lib/format";
import type { Route } from "./+types/order-receipts";

// P-05 入荷の登録。明細ごとに入荷数を入れる（分納）。一括入荷で残りを全部入れる。
const ReceiptOrderQuery = graphql(`
  query ReceiptOrder($id: ID!) {
    purchaseOrder(id: $id) {
      id
      status
      supplier {
        name
      }
      lines {
        id
        itemName
        quantity
        receivedQuantity
        remainingQuantity
      }
    }
  }
`);

const RecordReceiptsMutation = graphql(`
  mutation RecordReceipts($id: ID!, $receipts: [ReceiptInput!]!, $receivedOn: ISO8601Date!) {
    recordReceipts(purchaseOrderId: $id, receipts: $receipts, receivedOn: $receivedOn) {
      id
    }
  }
`);

const ReceiveAllRemainingMutation = graphql(`
  mutation ReceiveAllRemaining($id: ID!, $receivedOn: ISO8601Date!) {
    receiveAllRemaining(purchaseOrderId: $id, receivedOn: $receivedOn) {
      id
    }
  }
`);

export async function loader({ params, context }: Route.LoaderArgs) {
  const { purchaseOrder } = await apiClient(context).request(ReceiptOrderQuery, { id: params.id });
  if (!purchaseOrder) throw new Response("発注が見つかりません。", { status: 404 });
  return { order: purchaseOrder };
}

export async function action({ params, request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const receivedOn = String(form.get("receivedOn"));
  const client = apiClient(context);
  const result =
    form.get("intent") === "all"
      ? await mutate(() => client.request(ReceiveAllRemainingMutation, { id: params.id, receivedOn }))
      : await mutate(() =>
          client.request(RecordReceiptsMutation, {
            id: params.id,
            receivedOn,
            // 入荷数は明細ごとに「quantity-明細ID」で届く。残りのない明細は入力欄を出さないため届かない。
            receipts: [...form.entries()]
              .filter(([name, value]) => name.startsWith("quantity-") && Number(value) > 0)
              .map(([name, value]) => ({ lineId: name.slice("quantity-".length), quantity: Number(value) })),
          }),
        );
  if (!result.ok) return { error: result.error };
  return redirect(`/orders/${params.id}`);
}

export default function OrderReceipts({ loaderData, actionData }: Route.ComponentProps) {
  const { order } = loaderData;
  return (
    <>
      <PageHeader
        title={`発注 ${order.id} の入荷`}
        breadcrumb={
          <>
            <Link to="/orders">発注</Link> ／ <Link to={`/orders/${order.id}`}>発注 {order.id}</Link> ／ 入荷の登録
          </>
        }
      />
      <ErrorMessage message={actionData?.error} />
      {order.status !== "ORDERED" ? (
        <Card>
          <p className="text-sm">発注済の発注だけに入荷を登録できます。</p>
        </Card>
      ) : (
        <Form method="post">
          <Card>
            <div className="mb-4 max-w-xs">
              <Field label="入荷日" required>
                <input type="date" name="receivedOn" required defaultValue={today()} className={`${inputClass} font-num`} />
              </Field>
            </div>
            <Table head={["品目", "発注数", "入荷済", "残り", "今回の入荷数"]} numeric={[1, 2, 3]}>
              {order.lines.map((line) => (
                <tr key={line.id}>
                  <td className={cellClass}>{line.itemName}</td>
                  <td className={numberCellClass}>{line.quantity}</td>
                  <td className={numberCellClass}>{line.receivedQuantity}</td>
                  <td className={numberCellClass}>{line.remainingQuantity}</td>
                  <td className={cellClass}>
                    {line.remainingQuantity > 0 && (
                      <label>
                        <span className="sr-only">{line.itemName}の今回の入荷数</span>
                        <input
                          name={`quantity-${line.id}`}
                          type="number"
                          min={0}
                          max={line.remainingQuantity}
                          step={1}
                          defaultValue={0}
                          className={`${inputClass} w-24 font-num`}
                        />
                      </label>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          </Card>
          <FormFooter>
            <Link to={`/orders/${order.id}`} className={buttonClass("secondary")}>
              やめる
            </Link>
            <button type="submit" name="intent" value="all" className={buttonClass("secondary")}>
              残りを一括入荷する
            </button>
            <button type="submit" name="intent" value="record" className={buttonClass("primary")}>
              入荷を登録する
            </button>
          </FormFooter>
        </Form>
      )}
    </>
  );
}
