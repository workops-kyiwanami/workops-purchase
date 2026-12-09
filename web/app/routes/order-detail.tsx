import { Fragment } from "react";
import { Form, Link, useNavigation } from "react-router";
import { StatusBadge } from "~/components/status-badge";
import {
  buttonClass,
  Card,
  cellClass,
  ConfirmDialog,
  Count,
  ErrorMessage,
  Field,
  fileInputClass,
  inputClass,
  numberCellClass,
  PageHeader,
  smallButtonClass,
  Table,
} from "~/components/ui";
import { graphql } from "~/gql";
import { apiClient, mutate } from "~/lib/api.server";
import { getEnv } from "~/lib/context";
import { date, dateTime, taxCategoryLabels, yen } from "~/lib/format";
import { uploadQuoteFile } from "~/lib/order-form.server";
import { useViewer } from "~/lib/viewer";
import type { Route } from "./+types/order-detail";

// P-04 発注詳細。明細・版の履歴・入荷の記録を見せ、発注・取消・納入完了・逆記録を行う。
const OrderDetailQuery = graphql(`
  query OrderDetail($id: ID!) {
    purchaseOrder(id: $id) {
      id
      status
      version
      quoteAmount
      hasQuoteFile
      total
      orderedAt
      supplier {
        name
      }
      lines {
        id
        itemName
        quantity
        unitPrice
        taxCategory
        amount
        receivedQuantity
        closedQuantity
        remainingQuantity
        arrangementRequest {
          requestId
          title
        }
      }
      taxSummary {
        taxCategory
        subtotal
        tax
      }
      versions {
        version
        reason
        operatorName
        createdAt
      }
      events {
        kind
        reason
        operatorName
        createdAt
      }
      receipts {
        id
        itemName
        quantity
        receivedOn
        reason
        operatorName
        isReversal
        isReversed
        inspectedAt
      }
    }
  }
`);

const PlaceMutation = graphql(`
  mutation PlacePurchaseOrder($id: ID!) {
    placePurchaseOrder(id: $id) {
      id
    }
  }
`);
const CancelMutation = graphql(`
  mutation CancelPurchaseOrder($id: ID!, $reason: String!) {
    cancelPurchaseOrder(id: $id, reason: $reason) {
      id
    }
  }
`);
const CompleteDeliveryMutation = graphql(`
  mutation CompleteDelivery($id: ID!, $reason: String!) {
    completeDelivery(id: $id, reason: $reason) {
      id
    }
  }
`);
const ReverseReceiptMutation = graphql(`
  mutation ReverseReceipt($receiptId: ID!, $reason: String!) {
    reverseReceipt(receiptId: $receiptId, reason: $reason) {
      id
    }
  }
`);

export async function loader({ params, request, context }: Route.LoaderArgs) {
  const { purchaseOrder } = await apiClient(context).request(OrderDetailQuery, { id: params.id });
  if (!purchaseOrder) throw new Response("発注が見つかりません。", { status: 404 });
  // 明細の申請は WorkOps の申請詳細へのリンクにする。
  return { order: purchaseOrder, notice: new URL(request.url).searchParams.get("notice"), workopsWebUrl: getEnv(context).WORKOPS_WEB_URL };
}

export async function action({ params, request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const client = apiClient(context);
  const reason = String(form.get("reason") ?? "").trim();
  switch (form.get("intent")) {
    case "place":
      return mutate(() => client.request(PlaceMutation, { id: params.id }));
    case "cancel":
      return mutate(() => client.request(CancelMutation, { id: params.id, reason }));
    case "completeDelivery":
      return mutate(() => client.request(CompleteDeliveryMutation, { id: params.id, reason }));
    case "reverse":
      return mutate(() => client.request(ReverseReceiptMutation, { receiptId: String(form.get("receiptId")), reason }));
    case "quote": {
      const file = form.get("quoteFile");
      if (!(file instanceof File) || file.size === 0) return { ok: false as const, error: "見積書のファイルを選んでください。" };
      const error = await uploadQuoteFile(context, params.id, file);
      return error ? { ok: false as const, error } : { ok: true as const, data: null };
    }
    default:
      throw new Response("不正な操作です。", { status: 400 });
  }
}

/** 理由を入れて確定する操作（納入完了・取消・逆記録）。ボタンから確認ダイアログを開き、その中で理由を入れる。 */
function ReasonDialog({
  intent,
  label,
  triggerKind,
  title,
  description,
  confirmLabel,
  confirmKind,
  receiptId,
}: {
  intent: string;
  label: string;
  triggerKind: "danger" | "secondary";
  title: string;
  description: string;
  confirmLabel: string;
  confirmKind: "primary" | "destructive";
  receiptId?: string;
}) {
  return (
    <ConfirmDialog
      title={title}
      description={description}
      trigger={(open) => (
        // 表の行の中に置く逆記録は、小さい枠なしのボタンにする。
        <button type="button" onClick={open} className={receiptId ? smallButtonClass("ghost") : buttonClass(triggerKind)}>
          {label}
        </button>
      )}
    >
      {(close) => (
        <Form method="post" onSubmit={close}>
          <input type="hidden" name="intent" value={intent} />
          {receiptId && <input type="hidden" name="receiptId" value={receiptId} />}
          <Field label={`${label}の理由`} required>
            <textarea name="reason" required rows={3} className={`${inputClass} h-auto py-2`} />
          </Field>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={close} className={buttonClass("secondary")}>
              やめる
            </button>
            <button type="submit" className={buttonClass(confirmKind)}>
              {confirmLabel}
            </button>
          </div>
        </Form>
      )}
    </ConfirmDialog>
  );
}

export default function OrderDetail({ loaderData, actionData }: Route.ComponentProps) {
  const { order, notice, workopsWebUrl } = loaderData;
  const viewer = useViewer();
  const busy = useNavigation().state !== "idle";
  const editable = order.status === "DRAFT" || order.status === "ORDERED";
  const hasReceipts = order.receipts.length > 0;
  const error = actionData && !actionData.ok ? actionData.error : notice;
  // 版と取消・納入完了を、起きた順に並べる。
  const history = [
    ...order.versions.map((version) => ({ at: version.createdAt, label: `第${version.version}版`, operator: version.operatorName, reason: version.reason })),
    ...order.events.map((event) => ({ at: event.createdAt, label: event.kind === "cancel" ? "取消" : "納入完了", operator: event.operatorName, reason: event.reason })),
  ].sort((a, b) => String(a.at).localeCompare(String(b.at)));

  return (
    <>
      <PageHeader
        title={`発注 ${order.id}`}
        breadcrumb={
          <>
            <Link to="/orders">発注</Link> ／ 発注 {order.id}
          </>
        }
        badges={
          <>
            <StatusBadge status={order.status} />
            <Count>
              {order.supplier.name}・第{order.version}版
            </Count>
          </>
        }
        actions={
          <>
            <a href={`/orders/${order.id}/pdf`} className={buttonClass("secondary")}>
              発注書 PDF
            </a>
            {editable && !hasReceipts && (
              <Link to={`/orders/${order.id}/edit`} className={buttonClass("secondary")}>
                編集
              </Link>
            )}
            {viewer.isManager && editable && (
              <ReasonDialog
                intent="cancel"
                label="取消"
                triggerKind="danger"
                title={`発注 ${order.id} の残りを取り消しますか？`}
                description="未入荷の分を取り消します。入荷済みの分は残ります。申請の購買状況は「手配中止」になります。"
                confirmLabel="取り消す"
                confirmKind="destructive"
              />
            )}
            {order.status === "ORDERED" && (
              <ReasonDialog
                intent="completeDelivery"
                label="納入完了"
                triggerKind="secondary"
                title={`発注 ${order.id} の入荷を締めますか？`}
                description="残りの数量を待たずに入荷を締めます。"
                confirmLabel="納入完了にする"
                confirmKind="primary"
              />
            )}
            {order.status === "ORDERED" && (
              <Link to={`/orders/${order.id}/receipts`} className={buttonClass("primary")}>
                入荷の登録
              </Link>
            )}
            {order.status === "DRAFT" && (
              <Form method="post">
                <input type="hidden" name="intent" value="place" />
                <button type="submit" disabled={busy} className={buttonClass("primary")}>
                  発注する
                </button>
              </Form>
            )}
          </>
        }
      />
      <ErrorMessage message={error} />

      <Card title="明細">
        <Table head={["申請", "品目", "数量", "単価", "税率", "金額", "入荷済", "打ち切り", "残り"]} numeric={[2, 3, 4, 5, 6, 7, 8]}>
          {order.lines.map((line) => (
            <tr key={line.id}>
              <td className={cellClass}>
                <a href={`${workopsWebUrl}/requests/${line.arrangementRequest.requestId}`} className="text-primary underline">
                  {line.arrangementRequest.title}
                </a>
              </td>
              <td className={cellClass}>{line.itemName}</td>
              <td className={numberCellClass}>{line.quantity}</td>
              <td className={numberCellClass}>{yen(line.unitPrice)}</td>
              <td className={numberCellClass}>{taxCategoryLabels[line.taxCategory]}</td>
              <td className={numberCellClass}>{yen(line.amount)}</td>
              <td className={numberCellClass}>{line.receivedQuantity}</td>
              <td className={numberCellClass}>{line.closedQuantity}</td>
              <td className={numberCellClass}>{line.remainingQuantity}</td>
            </tr>
          ))}
        </Table>
        <dl className="mt-4 text-right text-sm text-muted-foreground">
          {order.taxSummary.map((row) => (
            <div key={row.taxCategory}>
              <dt className="inline">{taxCategoryLabels[row.taxCategory]} 対象 </dt>
              <dd className="inline font-num">
                {yen(row.subtotal)}　消費税 {yen(row.tax)}
              </dd>
            </div>
          ))}
          <div className="text-lg/7 font-bold text-foreground">
            <dt className="inline">合計（税込） </dt>
            <dd className="inline font-num">{yen(order.total)}</dd>
          </div>
        </dl>
      </Card>

      <Card title="入荷の記録">
        <Table head={["日付", "品目", "数量", "操作者", "理由", "検収", ""]} numeric={[2]} empty={hasReceipts ? undefined : "入荷はまだありません。"}>
          {order.receipts.map((receipt) => (
            <tr key={receipt.id} className={receipt.isReversal || receipt.isReversed ? "text-muted-foreground" : undefined}>
              <td className={`${cellClass} font-num`}>{date(receipt.receivedOn)}</td>
              <td className={cellClass}>
                {receipt.itemName}
                {receipt.isReversal && <span className="ml-1 text-xs">（逆記録）</span>}
                {receipt.isReversed && <span className="ml-1 text-xs">（打ち消し済み）</span>}
              </td>
              <td className={numberCellClass}>{receipt.quantity}</td>
              <td className={cellClass}>{receipt.operatorName}</td>
              <td className={cellClass}>{receipt.reason ?? "—"}</td>
              <td className={cellClass}>{receipt.inspectedAt ? dateTime(receipt.inspectedAt) : "—"}</td>
              <td className={cellClass}>
                {viewer.isManager && !receipt.isReversal && !receipt.isReversed && !receipt.inspectedAt && (
                  <ReasonDialog
                    intent="reverse"
                    label="逆記録"
                    triggerKind="danger"
                    title="この入荷を打ち消しますか？"
                    description={`「${receipt.itemName}」${receipt.quantity}点の入荷を打ち消す記録を残します。元の入荷は消えません。`}
                    confirmLabel="逆記録する"
                    confirmKind="destructive"
                    receiptId={receipt.id}
                  />
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card title="見積と版の履歴">
        <dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground">採用した見積</dt>
          <dd>
            <span className="font-num">{yen(order.quoteAmount)}</span>
            {order.hasQuoteFile && (
              <a href={`/orders/${order.id}/quote-file`} className="ml-3 text-primary underline">
                見積書をダウンロード
              </a>
            )}
            {editable && (
              <Form method="post" encType="multipart/form-data" className="mt-2 flex flex-wrap items-center gap-2">
                <input type="hidden" name="intent" value="quote" />
                <label>
                  <span className="sr-only">{order.hasQuoteFile ? "見積書を差し替える" : "見積書を添付する"}</span>
                  <input type="file" name="quoteFile" required accept=".pdf,image/*" className={fileInputClass} />
                </label>
                <button type="submit" className={smallButtonClass("secondary")}>
                  {order.hasQuoteFile ? "差し替える" : "添付する"}
                </button>
              </Form>
            )}
          </dd>
          {history.map((row) => (
            <Fragment key={`${row.at}-${row.label}`}>
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd>
                {row.reason}（<span className="font-num">{dateTime(row.at)}</span>・{row.operator}）
              </dd>
            </Fragment>
          ))}
        </dl>
      </Card>

    </>
  );
}
