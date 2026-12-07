import type { PurchaseOrderStatus } from "~/gql/graphql";
import { orderStatusLabels } from "~/lib/format";

const styles: Record<PurchaseOrderStatus, string> = {
  DRAFT: "bg-stone-100 text-stone-700 ring-stone-300",
  ORDERED: "bg-sky-50 text-sky-800 ring-sky-300",
  COMPLETED: "bg-emerald-50 text-emerald-800 ring-emerald-300",
  CANCELLED: "bg-red-50 text-red-800 ring-red-300",
};

/** 発注の状態（作成中・発注済・完了・取消）を色と文字で見せる。 */
export function StatusBadge({ status }: { status: PurchaseOrderStatus }) {
  return (
    <span className={`inline-flex shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${styles[status]}`}>
      {orderStatusLabels[status]}
    </span>
  );
}
