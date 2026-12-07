import { Form, Link } from "react-router";
import { buttonClass, Card, cellClass, PageHeader, Table } from "~/components/ui";
import { graphql } from "~/gql";
import { apiClient } from "~/lib/api.server";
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
  return apiClient(context).request(ArrangementRequestsQuery);
}

export default function Arrangements({ loaderData }: Route.ComponentProps) {
  const requests = loaderData.arrangementRequests;
  return (
    <>
      <PageHeader title="手配待ち" description="WorkOps で承認された、購買手配ありの申請です。選んで発注を作ります。" />
      <Card>
        <Form method="get" action="/orders/new">
          <Table head={["", "申請ID", "件名", "申請者", "申請種別", "承認日", "関連資産"]} empty={requests.length ? undefined : "手配待ちの申請はありません。"}>
            {requests.map((request) => (
              <tr key={request.id}>
                <td className={cellClass}>
                  <label>
                    <span className="sr-only">{request.title}を選ぶ</span>
                    <input type="checkbox" name="requests" value={request.id} className="size-4 accent-brand-600" />
                  </label>
                </td>
                <td className={cellClass}>{request.requestId}</td>
                <td className={cellClass}>{request.title}</td>
                <td className={cellClass}>{request.requesterName}</td>
                <td className={cellClass}>{request.requestTypeName}</td>
                <td className={cellClass}>{date(request.approvedAt)}</td>
                <td className={cellClass}>{request.relatedAssetCode ?? "—"}</td>
              </tr>
            ))}
          </Table>
          {requests.length > 0 && (
            <div className="mt-4 flex gap-2">
              <button type="submit" className={buttonClass("primary")}>
                選んだ申請で発注を作る
              </button>
              <Link to="/orders" className={buttonClass("secondary")}>
                発注一覧
              </Link>
            </div>
          )}
        </Form>
      </Card>
    </>
  );
}
