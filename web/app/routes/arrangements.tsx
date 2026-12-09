import { Form } from "react-router";
import { buttonClass, Card, cellClass, Count, numberCellClass, PageHeader, Table } from "~/components/ui";
import { graphql } from "~/gql";
import { apiClient } from "~/lib/api.server";
import { getEnv } from "~/lib/context";
import { date } from "~/lib/format";
import type { Route } from "./+types/arrangements";

// P-01 手配待ち一覧。選んだ申請で発注を作る。
const ArrangementRequestsQuery = graphql(`
  query ArrangementRequests {
    arrangementRequests {
      id
      requestId
      title
      requesterName
      requestTypeName
      approvedAt
      relatedAssetCode
    }
  }
`);

export async function loader({ context }: Route.LoaderArgs) {
  const data = await apiClient(context).request(ArrangementRequestsQuery);
  // 件名は WorkOps の申請詳細へのリンクにする。
  return { ...data, workopsWebUrl: getEnv(context).WORKOPS_WEB_URL };
}

export default function Arrangements({ loaderData }: Route.ComponentProps) {
  const { arrangementRequests: requests, workopsWebUrl } = loaderData;
  return (
    <>
      <PageHeader
        title="手配待ち"
        badges={<Count>{requests.length}件</Count>}
        description="WorkOps で承認された、購買手配ありの申請です。選んで発注を作ります。"
        actions={
          requests.length > 0 && (
            <button type="submit" form="arrangement-form" className={buttonClass("primary")}>
              選んだ申請で発注を作る
            </button>
          )
        }
      />
      <Card>
        <Form id="arrangement-form" method="get" action="/orders/new">
          <Table head={["", "申請ID", "件名", "申請者", "申請種別", "承認日", "関連資産"]} numeric={[1, 5]} empty={requests.length ? undefined : "手配待ちの申請はありません。"}>
            {requests.map((request) => (
              <tr key={request.id}>
                <td className={cellClass}>
                  <label>
                    <span className="sr-only">{request.title}を選ぶ</span>
                    <input type="checkbox" name="requests" value={request.id} className="size-4 accent-primary" />
                  </label>
                </td>
                <td className={numberCellClass}>{request.requestId}</td>
                <td className={cellClass}>
                  <a href={`${workopsWebUrl}/requests/${request.requestId}`} className="text-primary underline">
                    {request.title}
                  </a>
                </td>
                <td className={cellClass}>{request.requesterName}</td>
                <td className={cellClass}>{request.requestTypeName}</td>
                <td className={numberCellClass}>{date(request.approvedAt)}</td>
                <td className={cellClass}>{request.relatedAssetCode ?? "—"}</td>
              </tr>
            ))}
          </Table>
        </Form>
      </Card>
    </>
  );
}
