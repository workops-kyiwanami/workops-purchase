import { Form, Link, redirect } from "react-router";
import { buttonClass, Card, cellClass, ErrorMessage, Field, FormFooter, inputClass, numberCellClass, PageHeader, Table } from "~/components/ui";
import { graphql } from "~/gql";
import { apiClient, mutate } from "~/lib/api.server";
import { today } from "~/lib/format";
import type { Route } from "./+types/order-receipts";

// P-05 入荷の登録。明細ごとに入荷数を入れる（分納）。「残りを入れる」で入力欄に残りの数を入れてから登録する。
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

export async function loader({ params, context }: Route.LoaderArgs) {
  const { purchaseOrder } = await apiClient(context).request(ReceiptOrderQuery, { id: params.id });
  if (!purchaseOrder) throw new Response("発注が見つかりません。", { status: 404 });
  return { order: purchaseOrder };
}

export async function action({ params, request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const receivedOn = String(form.get("receivedOn"));
  const client = apiClient(context);
  const result = await mutate(() =>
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
        title="入荷の登録"
        breadcrumb={
          <>
            <Link to="/orders">発注</Link> ／ <Link to={`/orders/${order.id}`}>発注 {order.id}</Link> ／ 入荷の登録
          </>
        }
      />
      <ErrorMessage message={actionData?.error} />
      {order.status !== "ORDERED" ? (
        <Card>
          <p className="text-sm">発注済の発注だけ入荷を登録できます。</p>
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
                    {line.remainingQuantity > 0 ? (
                      <label>
                        <span className="sr-only">{line.itemName}の今回の入荷数</span>
                        {/* inputClass の w-full と幅がぶつからないよう、幅は置き換えて付ける */}
                        <input
                          name={`quantity-${line.id}`}
                          type="number"
                          min={0}
                          max={line.remainingQuantity}
                          step={1}
                          defaultValue={0}
                          data-remaining
                          className={`${inputClass.replace("w-full", "w-24")} font-num`}
                        />
                      </label>
                    ) : (
                      <span className="text-muted-foreground">入荷済</span>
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
            {/* 残りの数を入力欄に入れるだけ。登録は「入荷を登録」で行う */}
            <button
              type="button"
              onClick={(event) =>
                event.currentTarget.form
                  ?.querySelectorAll<HTMLInputElement>("input[data-remaining]")
                  .forEach((input) => (input.value = input.max))
              }
              className={buttonClass("secondary")}
            >
              残りを入れる
            </button>
            <button type="submit" className={buttonClass("primary")}>
              入荷を登録
            </button>
          </FormFooter>
        </Form>
      )}
    </>
  );
}
