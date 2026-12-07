import { Form, Link } from "react-router";
import { StatusBadge } from "~/components/status-badge";
import { buttonClass, Card, cellClass, Field, inputClass, numberCellClass, PageHeader, Table } from "~/components/ui";
import { graphql } from "~/gql";
import type { PurchaseOrderStatus } from "~/gql/graphql";
import { apiClient } from "~/lib/api.server";
import { date, orderStatuses, orderStatusLabels, yen } from "~/lib/format";
import type { Route } from "./+types/orders";

// P-02 発注一覧。状態と仕入先で絞り込む。
const PurchaseOrdersQuery = graphql(`
  query PurchaseOrders($status: PurchaseOrderStatus, $supplierId: ID) {
    purchaseOrders(status: $status, supplierId: $supplierId) {
      id
      status
      version
      total
      createdAt
      orderedAt
      supplier {
        name
      }
      lines {
        itemName
      }
    }
    suppliers {
      id
      name
    }
  }
`);

const statuses: readonly string[] = orderStatuses;

export async function loader({ request, context }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  const supplierId = url.searchParams.get("supplierId");
  const data = await apiClient(context).request(PurchaseOrdersQuery, {
    status: status && statuses.includes(status) ? (status as PurchaseOrderStatus) : null,
    supplierId: supplierId || null,
  });
  return { ...data, status, supplierId };
}

export default function Orders({ loaderData }: Route.ComponentProps) {
  const { purchaseOrders, suppliers, status, supplierId } = loaderData;
  return (
    <>
      <PageHeader title="発注" description="発注を状態と仕入先で絞り込みます。" />
      <Card>
        <Form method="get" className="mb-4 flex flex-wrap items-end gap-3">
          <Field label="状態">
            <select name="status" defaultValue={status ?? ""} className={inputClass}>
              <option value="">すべて</option>
              {statuses.map((value) => (
                <option key={value} value={value}>
                  {orderStatusLabels[value]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="仕入先">
            <select name="supplierId" defaultValue={supplierId ?? ""} className={inputClass}>
              <option value="">すべて</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </Field>
          <button type="submit" className={buttonClass("secondary")}>
            絞り込む
          </button>
        </Form>
        <Table head={["発注番号", "状態", "仕入先", "品目", "合計（税込）", "作成日", "発注日"]} empty={purchaseOrders.length ? undefined : "発注はありません。"}>
          {purchaseOrders.map((order) => (
            <tr key={order.id}>
              <td className={cellClass}>
                <Link to={`/orders/${order.id}`} className="font-medium text-brand-700 underline">
                  {order.id}
                </Link>
                <span className="ml-1 text-xs text-stone-500">第{order.version}版</span>
              </td>
              <td className={cellClass}>
                <StatusBadge status={order.status} />
              </td>
              <td className={cellClass}>{order.supplier.name}</td>
              <td className={cellClass}>{order.lines.map((line) => line.itemName).join("、")}</td>
              <td className={numberCellClass}>{yen(order.total)}</td>
              <td className={cellClass}>{date(order.createdAt)}</td>
              <td className={cellClass}>{date(order.orderedAt)}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
