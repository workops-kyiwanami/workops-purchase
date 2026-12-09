import { useState } from "react";
import { Form, Link, useNavigation } from "react-router";
import { StatusBadge } from "~/components/status-badge";
import {
  buttonClass,
  Card,
  cellClass,
  ConfirmDialog,
  codeCellClass,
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

// P-04 発注詳細。明細・入荷の記録・見積・履歴を見せ、発注・取消（作成中は破棄）・入荷を締める・入荷の取り消しを行う。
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
      if (!(file instanceof File) || file.size === 0) return { ok: false as const, error: "見積書のファイルを選択してください。" };
      const error = await uploadQuoteFile(context, params.id, file);
      return error ? { ok: false as const, error } : { ok: true as const, data: null };
    }
    default:
      throw new Response("不正な操作です。", { status: 400 });
  }
}

/**
 * 理由を入れて確定する操作（取消・破棄・入荷を締める・入荷の取り消し）。ボタンから確認ダイアログを開き、その中で理由を入れる。
 * 理由が空のまま確定を押したときは、ダイアログを閉じずに入力欄の下にエラー文を出す（デザインシステムの ConfirmDialog）。
 */
function ReasonDialog({
  intent,
  label,
  trigger,
  title,
  description,
  confirmLabel,
  confirmKind,
  receiptId,
}: {
  intent: string;
  label: string;
  trigger: string;
  title: string;
  description: string;
  confirmLabel: string;
  confirmKind: "primary" | "destructive";
  receiptId?: string;
}) {
  const [reasonMissing, setReasonMissing] = useState(false);
  return (
    <ConfirmDialog
      title={title}
      description={description}
      trigger={(open) => (
        <button type="button" onClick={open} className={trigger}>
          {label}
        </button>
      )}
    >
      {(close) => (
        <Form
          method="post"
          noValidate
          onSubmit={(event) => {
            const reason = event.currentTarget.querySelector("textarea");
            if (!reason?.value.trim()) {
              event.preventDefault();
              setReasonMissing(true);
              return;
            }
            close();
          }}
        >
          <input type="hidden" name="intent" value={intent} />
          {receiptId && <input type="hidden" name="receiptId" value={receiptId} />}
          <Field label="理由" required>
            <textarea name="reason" rows={4} className={`${inputClass} h-auto py-2 ${reasonMissing ? "border-destructive" : ""}`} />
          </Field>
          {reasonMissing && <p className="mt-1 text-sm text-destructive">理由を入力してください。</p>}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" data-cancel onClick={close} className={buttonClass("secondary")}>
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

/** 発注する前の確認。発注すると作成中に戻せないため、確認を挟む。 */
function PlaceDialog({ orderId, busy }: { orderId: string; busy: boolean }) {
  return (
    <ConfirmDialog
      title={`発注 ${orderId} の発注`}
      description="作成中に戻せません。"
      trigger={(open) => (
        <button type="button" onClick={open} disabled={busy} className={buttonClass("primary")}>
          発注
        </button>
      )}
    >
      {(close) => (
        <Form method="post" onSubmit={close} className="flex justify-end gap-2">
          <input type="hidden" name="intent" value="place" />
          <button type="button" data-cancel onClick={close} className={buttonClass("secondary")}>
            やめる
          </button>
          <button type="submit" className={buttonClass("primary")}>
            発注
          </button>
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
  // 入荷の進み具合は状態のバッジに混ぜず、数で別に見せる（デザインシステムの「状態のバッジは1つ」）
  const quantity = order.lines.reduce((sum, line) => sum + line.quantity, 0);
  const received = order.lines.reduce((sum, line) => sum + line.receivedQuantity, 0);
  const closed = order.lines.reduce((sum, line) => sum + line.closedQuantity, 0);
  // 版と、取消・入荷を締めたことを、起きた順に並べる。
  const history = [
    ...order.versions.map((version) => ({
      at: version.createdAt,
      label: version.version === 1 ? "作成" : `編集（第${version.version}版）`,
      operator: version.operatorName,
      reason: version.version === 1 ? "—" : version.reason,
    })),
    ...order.events.map((event) => ({
      at: event.createdAt,
      label: event.kind === "cancel" ? "取消" : "入荷締め",
      operator: event.operatorName,
      reason: event.reason,
    })),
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
        badges={<StatusBadge status={order.status} />}
        actions={
          <>
            {/* 危険な操作は主操作から離して左に置く（デザインシステムの「操作の置き場所」） */}
            {viewer.isManager && order.status === "DRAFT" && (
              <ReasonDialog
                intent="cancel"
                label="破棄"
                trigger={`${buttonClass("danger")} mr-3`}
                title={`発注 ${order.id} の破棄`}
                description="申請は手配待ちに戻ります。"
                confirmLabel="破棄"
                confirmKind="destructive"
              />
            )}
            {viewer.isManager && order.status === "ORDERED" && (
              <ReasonDialog
                intent="cancel"
                label="取り消す"
                trigger={`${buttonClass("danger")} mr-3`}
                title={`発注 ${order.id} の取消`}
                description="まだ入荷していない分を取り消します。"
                confirmLabel="取り消す"
                confirmKind="destructive"
              />
            )}
            {order.status === "ORDERED" && (
              <ReasonDialog
                intent="completeDelivery"
                label="入荷を締める"
                trigger={buttonClass("secondary")}
                title={`発注 ${order.id} の入荷締め`}
                description="残りの入荷を待たずに、発注を完了にします。"
                confirmLabel="入荷を締める"
                confirmKind="primary"
              />
            )}
            {editable && !hasReceipts && (
              <Link to={`/orders/${order.id}/edit`} className={buttonClass("secondary")}>
                編集
              </Link>
            )}
            {order.status === "ORDERED" && (
              <Link to={`/orders/${order.id}/receipts`} className={buttonClass("primary")}>
                入荷を登録
              </Link>
            )}
            {order.status === "DRAFT" && <PlaceDialog orderId={order.id} busy={busy} />}
          </>
        }
      />
      <ErrorMessage message={error} />

      <Card>
        <dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-2">
          <dt className="text-muted-foreground">仕入先</dt>
          <dd>{order.supplier.name}</dd>
          <dt className="text-muted-foreground">発注日</dt>
          <dd className="font-num">{date(order.orderedAt)}</dd>
          <dt className="text-muted-foreground">入荷</dt>
          <dd>
            <span className="font-num">
              {received} / {quantity}
            </span>
            {closed > 0 && <span className="ml-3 text-muted-foreground">入荷しない数 <span className="font-num">{closed}</span></span>}
          </dd>
          <dt className="text-muted-foreground">版</dt>
          <dd>
            第{order.version}版
          </dd>
          <dt className="text-muted-foreground">発注書</dt>
          <dd>
            <a href={`/orders/${order.id}/pdf`} className="text-primary underline">
              発注書 PDF を開く
            </a>
          </dd>
        </dl>
        {editable && hasReceipts && <p className="mt-3 text-sm text-muted-foreground">入荷のある発注は編集できません。</p>}
      </Card>

      <Card title="明細">
        <Table head={["申請", "品目", "数量", "単価", "税率", "金額", "入荷済", "入荷しない数", "残り"]} numeric={[2, 3, 4, 5, 6, 7, 8]}>
          {order.lines.map((line) => (
            <tr key={line.id}>
              <td className={cellClass}>
                <a href={`${workopsWebUrl}/requests/${line.arrangementRequest.requestId}`}>{line.arrangementRequest.title}</a>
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
          <div className="font-bold text-foreground">
            <dt className="inline">合計（税込） </dt>
            <dd className="inline font-num">{yen(order.total)}</dd>
          </div>
        </dl>
      </Card>

      <Card title="入荷の記録">
        <Table head={["種別", "日付", "品目", "数量", "操作者", "理由", "検収", ""]} numeric={[3]} empty={hasReceipts ? undefined : "入荷はまだありません。"}>
          {order.receipts.map((receipt) => (
            <tr key={receipt.id} className={receipt.isReversed ? "text-muted-foreground" : undefined}>
              <td className={`${cellClass} whitespace-nowrap`}>
                {receipt.isReversal ? "入荷の取り消し" : "入荷"}
                {receipt.isReversed && <span className="ml-1 text-xs">（取り消し済）</span>}
              </td>
              <td className={codeCellClass}>{date(receipt.receivedOn)}</td>
              <td className={`${cellClass} whitespace-nowrap`}>{receipt.itemName}</td>
              <td className={numberCellClass}>{receipt.quantity}</td>
              <td className={`${cellClass} whitespace-nowrap`}>{receipt.operatorName}</td>
              <td className={cellClass}>{receipt.reason ?? "—"}</td>
              <td className={`${cellClass} whitespace-nowrap`}>
                {receipt.isReversal ? "—" : receipt.inspectedAt ? <span className="font-num">検収済 {dateTime(receipt.inspectedAt)}</span> : "未検収"}
              </td>
              <td className={`${cellClass} text-right`}>
                {viewer.isManager && !receipt.isReversal && !receipt.isReversed && !receipt.inspectedAt && (
                  <ReasonDialog
                    intent="reverse"
                    label="入荷を取り消す"
                    trigger={smallButtonClass("danger")}
                    title="入荷の取り消し"
                    description={`「${receipt.itemName}」${receipt.quantity}点`}
                    confirmLabel="入荷を取り消す"
                    confirmKind="destructive"
                    receiptId={receipt.id}
                  />
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card title="見積">
        <dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-2">
          <dt className="text-muted-foreground">見積金額</dt>
          <dd className="font-num">{yen(order.quoteAmount)}</dd>
          <dt className="text-muted-foreground">見積書</dt>
          <dd>
            {order.hasQuoteFile ? (
              <a href={`/orders/${order.id}/quote-file`} className="text-primary underline">
                見積書を開く
              </a>
            ) : (
              <span className="text-muted-foreground">添付されていません</span>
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
        </dl>
      </Card>

      <Card title="履歴">
        <Table head={["日時", "操作", "操作者", "理由"]}>
          {history.map((row) => (
            <tr key={`${row.at}-${row.label}`}>
              <td className={codeCellClass}>{dateTime(row.at)}</td>
              <td className={cellClass}>{row.label}</td>
              <td className={cellClass}>{row.operator}</td>
              <td className={cellClass}>{row.reason}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
