import { redirect } from "react-router";
import { OrderForm } from "~/components/order-form";
import { PageHeader } from "~/components/ui";
import { graphql } from "~/gql";
import { apiClient, mutate } from "~/lib/api.server";
import { parseOrderForm, uploadQuoteFile, validateOrderForm } from "~/lib/order-form.server";
import type { Route } from "./+types/order-new";

// P-03 発注の作成。手配待ち一覧で選んだ申請を明細にする。
const NewOrderQuery = graphql(`
  query NewOrder {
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

const CreatePurchaseOrderMutation = graphql(`
  mutation CreatePurchaseOrder($supplierId: ID!, $quoteAmount: Int, $lines: [PurchaseOrderLineInput!]!) {
    createPurchaseOrder(supplierId: $supplierId, quoteAmount: $quoteAmount, lines: $lines) {
      id
    }
  }
`);

export async function loader({ request, context }: Route.LoaderArgs) {
  const selected = new URL(request.url).searchParams.getAll("requests");
  const data = await apiClient(context).request(NewOrderQuery);
  const requests = data.arrangementRequests.filter((r) => selected.length === 0 || selected.includes(r.id));
  return { requests, suppliers: data.suppliers };
}

export async function action({ request, context }: Route.ActionArgs) {
  const values = parseOrderForm(await request.formData());
  const invalid = validateOrderForm(values);
  if (invalid) return { error: invalid };

  const result = await mutate(() =>
    apiClient(context).request(CreatePurchaseOrderMutation, {
      supplierId: values.supplierId,
      quoteAmount: values.quoteAmount,
      lines: values.lines,
    }),
  );
  if (!result.ok) return { error: result.error };
  const id = result.data.createPurchaseOrder.id;
  if (values.quoteFile) {
    const uploadError = await uploadQuoteFile(context, id, values.quoteFile);
    if (uploadError) return redirect(`/orders/${id}?notice=${encodeURIComponent(uploadError)}`);
  }
  return redirect(`/orders/${id}`);
}

export default function OrderNew({ loaderData, actionData }: Route.ComponentProps) {
  const { requests, suppliers } = loaderData;
  if (requests.length === 0) {
    return <PageHeader title="発注の作成" description="手配待ちの申請がありません。手配待ち一覧から申請を選んでください。" />;
  }
  return (
    <>
      <PageHeader title="発注の作成" description="申請ごとに品目・数量・金額を入れます。作成すると第1版として記録します。" />
      <OrderForm
        mode="create"
        suppliers={suppliers}
        requests={requests}
        defaultLines={requests.map((r) => ({ arrangementRequestId: r.id, itemName: "", quantity: 1, unitPrice: 0, taxCategory: "STANDARD" }))}
        error={actionData?.error}
        cancelTo="/arrangements"
      />
    </>
  );
}
