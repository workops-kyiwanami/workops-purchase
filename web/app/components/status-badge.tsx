import type { PurchaseOrderStatus } from "~/gql/graphql";
import { orderStatusLabels } from "~/lib/format";
import { Badge } from "./ui";

// デザインシステムの StatusBadge の対応：作成中=neutral、発注済=info、完了=success、取消=closed。
const tones = {
  DRAFT: "neutral",
  ORDERED: "info",
  COMPLETED: "success",
  CANCELLED: "closed",
} as const satisfies Record<PurchaseOrderStatus, string>;

/** 発注の状態（作成中・発注済・完了・取消）を色と文字で見せる。 */
export function StatusBadge({ status }: { status: PurchaseOrderStatus }) {
  return <Badge tone={tones[status]}>{orderStatusLabels[status]}</Badge>;
}
