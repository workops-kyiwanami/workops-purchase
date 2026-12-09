import { Link, redirect } from "react-router";
import { OrderForm } from "~/components/order-form";
import { PageHeader } from "~/components/ui";
import { graphql } from "~/gql";
import { apiClient, mutate } from "~/lib/api.server";
import { parseOrderForm, uploadQuoteFile } from "~/lib/order-form.server";
import type { Route } from "./+types/order-edit";

// P-03 発注の編集。保存すると版が上がり、理由を残す。
const EditOrderQuery = graphql(`
  query EditOrder($id: ID!) {
    purchaseOrder(id: $id) {
      id
      status
      version
      quoteAmount
      supplier {
        id
      }
      lines {
        itemName
        quantity
        unitPrice
        taxCategory
        arrangementRequest {
          id
          requestId
          title
        }
      }
    }
    arrangementRequests {
      id
      requestId
      title
    }
    suppliers(activeOnly: true) {
      id
      name
    }
  }
`);

const UpdatePurchaseOrderMutation = graphql(`
  mutation UpdatePurchaseOrder($id: ID!, $supplierId: ID!, $quoteAmount: Int, $lines: [PurchaseOrderLineInput!]!, $reason: String!) {
    updatePurchaseOrder(id: $id, supplierId: $supplierId, quoteAmount: $quoteAmount, lines: $lines, reason: $reason) {
      id
    }
  }
`);

export async function loader({ params, context }: Route.LoaderArgs) {
  const data = await apiClient(context).request(EditOrderQuery, { id: params.id });
  if (!data.purchaseOrder) throw new Response("発注が見つかりません。", { status: 404 });
  const own = data.purchaseOrder.lines.map((line) => line.arrangementRequest);
  // 発注に載っている申請と、まだ手配待ちの申請を、重ならないように並べる。
  const requests = [...own, ...data.arrangementRequests.filter((request) => !own.some((ownRequest) => ownRequest.id === request.id))];
  return { order: data.purchaseOrder, requests, suppliers: data.suppliers };
}

export async function action({ params, request, context }: Route.ActionArgs) {
  const values = parseOrderForm(await request.formData());

  const result = await mutate(() =>
    apiClient(context).request(UpdatePurchaseOrderMutation, {
      id: params.id,
      supplierId: values.supplierId,
      quoteAmount: values.quoteAmount,
      lines: values.lines,
      reason: values.reason,
    }),
  );
  if (!result.ok) return { error: result.error };
  if (values.quoteFile) {
    const uploadError = await uploadQuoteFile(context, params.id, values.quoteFile);
    if (uploadError) return redirect(`/orders/${params.id}?notice=${encodeURIComponent(uploadError)}`);
  }
  return redirect(`/orders/${params.id}`);
}

export default function OrderEdit({ loaderData, actionData }: Route.ComponentProps) {
  const { order, requests, suppliers } = loaderData;
  return (
    <>
      <PageHeader
        title={`発注 ${order.id} の編集`}
        breadcrumb={
          <>
            <Link to="/orders">発注</Link> ／ <Link to={`/orders/${order.id}`}>発注 {order.id}</Link> ／ 編集
          </>
        }
      />
      <OrderForm
        mode="edit"
        suppliers={suppliers}
        requests={requests}
        defaultSupplierId={order.supplier.id}
        defaultQuoteAmount={order.quoteAmount}
        defaultLines={order.lines.map((line) => ({
          arrangementRequestId: line.arrangementRequest.id,
          itemName: line.itemName,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          taxCategory: line.taxCategory,
        }))}
        error={actionData?.error}
        cancelTo={`/orders/${order.id}`}
      />
    </>
  );
}
