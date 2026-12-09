import { Link, redirect } from "react-router";
import { OrderForm } from "~/components/order-form";
import { PageHeader } from "~/components/ui";
import { graphql } from "~/gql";
import { apiClient, mutate } from "~/lib/api.server";
import { parseOrderForm, uploadQuoteFile } from "~/lib/order-form.server";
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
  const requests = data.arrangementRequests.filter((request) => selected.includes(request.id));
  return { requests, suppliers: data.suppliers };
}

export async function action({ request, context }: Route.ActionArgs) {
  const values = parseOrderForm(await request.formData());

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
  const breadcrumb = (
    <>
      <Link to="/orders">発注</Link> ／ 発注の作成
    </>
  );
  if (requests.length === 0) {
    return (
      <PageHeader
        title="発注の作成"
        breadcrumb={breadcrumb}
        description={
          <>
            <Link to="/arrangements" className="text-primary underline">手配待ち</Link>で、発注する申請を選択してください。
          </>
        }
      />
    );
  }
  return (
    <>
      {/* まだ保存していないので、状態のバッジは出さない */}
      <PageHeader title="発注の作成" breadcrumb={breadcrumb} />
      <OrderForm
        mode="create"
        suppliers={suppliers}
        requests={requests}
        defaultLines={requests.map((request) => ({ arrangementRequestId: request.id, itemName: "", quantity: 1, unitPrice: 0, taxCategory: "STANDARD" }))}
        error={actionData?.error}
        cancelTo="/arrangements"
      />
    </>
  );
}
