import { Form, Link } from "react-router";
import { StatusBadge } from "~/components/status-badge";
import { buttonClass, Card, cellClass, codeCellClass, inputClass, numberCellClass, PageHeader, Table } from "~/components/ui";
import { graphql } from "~/gql";
import { apiClient } from "~/lib/api.server";
import { date, orderStatuses, orderStatusLabels, yen } from "~/lib/format";
import type { Route } from "./+types/orders";

// P-02 発注一覧。状態と仕入先で絞り込む。発注は手配待ちで申請を選んで作る。
const PurchaseOrdersQuery = graphql(`
  query PurchaseOrders($status: PurchaseOrderStatus, $supplierId: ID) {
    purchaseOrders(status: $status, supplierId: $supplierId) {
      id
      status
      total
      orderedAt
      supplier {
        name
      }
      lines {
        itemName
        quantity
        receivedQuantity
      }
    }
    suppliers {
      id
      name
    }
  }
`);


export async function loader({ request, context }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  const supplierId = url.searchParams.get("supplierId");
  const data = await apiClient(context).request(PurchaseOrdersQuery, {
    status: orderStatuses.find((value) => value === status) ?? null,
    supplierId: supplierId || null,
  });
  return { ...data, status, supplierId };
}

export default function Orders({ loaderData }: Route.ComponentProps) {
  const { purchaseOrders, suppliers, status, supplierId } = loaderData;
  return (
    <>
      <PageHeader
        title="発注"
      />
      <Card>
        {/* 表の上の絞り込み。選んだ値が分かるよう、選択肢に「状態：」「仕入先：」を付ける。 */}
        <Form method="get" className="mb-4 flex flex-wrap items-center gap-2">
          <label>
            <span className="sr-only">状態</span>
            <select name="status" defaultValue={status ?? ""} className={`${inputClass} w-auto`}>
              <option value="">状態：すべて</option>
              {orderStatuses.map((value) => (
                <option key={value} value={value}>
                  状態：{orderStatusLabels[value]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">仕入先</span>
            <select name="supplierId" defaultValue={supplierId ?? ""} className={`${inputClass} w-auto`}>
              <option value="">仕入先：すべて</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  仕入先：{supplier.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={buttonClass("secondary")}>
            検索
          </button>
        </Form>
        {/* 状態のバッジには段階だけを出し、入荷の進み具合は「入荷」の列に数で出す */}
        <Table
          head={["発注番号", "状態", "入荷", "仕入先", "品目", "合計（税込）", "発注日"]}
          numeric={[2, 5, 6]}
          empty={purchaseOrders.length ? undefined : status || supplierId ? "条件に合う発注はありません。" : "発注はありません。"}
        >
          {purchaseOrders.map((order) => (
            <tr key={order.id}>
              <td className={codeCellClass}>
                <Link to={`/orders/${order.id}`}>{order.id}</Link>
              </td>
              <td className={cellClass}>
                <StatusBadge status={order.status} />
              </td>
              <td className={numberCellClass}>
                {order.lines.reduce((sum, line) => sum + line.receivedQuantity, 0)} / {order.lines.reduce((sum, line) => sum + line.quantity, 0)}
              </td>
              <td className={cellClass}>{order.supplier.name}</td>
              <td className={cellClass}>
                {order.lines[0]?.itemName}
                {order.lines.length > 1 && <span className="text-muted-foreground"> ほか{order.lines.length - 1}件</span>}
              </td>
              <td className={numberCellClass}>{yen(order.total)}</td>
              <td className={numberCellClass}>{date(order.orderedAt)}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
