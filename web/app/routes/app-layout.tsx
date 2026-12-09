import { Form, NavLink, Outlet } from "react-router";
import { graphql } from "~/gql";
import { apiClient } from "~/lib/api.server";
import { smallButtonClass } from "~/components/ui";
import { getEnv } from "~/lib/context";
import { loginMiddleware } from "~/lib/login-middleware.server";
import type { Route } from "./+types/app-layout";

export const middleware: Route.MiddlewareFunction[] = [loginMiddleware];

// 利用者と、左パネルに出す件数（手配待ち・検収できる入荷）を1回の問い合わせで取る。
const LayoutQuery = graphql(`
  query Layout {
    viewer {
      name
      isManager
      permissionSetCodes
    }
    arrangementRequestCount
    inspectableReceiptCount
  }
`);

export async function loader({ context }: Route.LoaderArgs) {
  const { viewer, arrangementRequestCount, inspectableReceiptCount } = await apiClient(context).request(LayoutQuery);
  return {
    viewer,
    workopsWebUrl: getEnv(context).WORKOPS_WEB_URL,
    arrangementCount: arrangementRequestCount,
    inspectionCount: inspectableReceiptCount,
  };
}

/** 共通ヘッダーのアプリの切替。権限セットのあるアプリだけを出す（WorkOps のヘッダーと同じ条件）。 */
function workopsApps(permissionSetCodes: string[]) {
  const has = (...codes: string[]) => codes.some((code) => permissionSetCodes.includes(code));
  const apps: { label: string; path: string }[] = [];
  if (has("REQUEST_VIEWER", "REQUEST_EDITOR", "REQUEST_MANAGER")) apps.push({ label: "申請", path: "/requests" });
  if (has("ASSET_VIEWER", "ASSET_EDITOR", "ASSET_MANAGER")) apps.push({ label: "資産", path: "/assets" });
  return apps;
}

const appLinkClass =
  "flex items-center border-y-2 border-t-transparent border-b-transparent px-3 text-sm text-muted-foreground hover:text-foreground";

function sideClass({ isActive }: { isActive: boolean }) {
  return `flex min-h-10 shrink-0 items-center gap-2 border-b-3 px-4 py-2 text-sm hover:bg-accent md:border-b-0 md:border-l-3 ${
    isActive ? "border-primary font-bold" : "border-transparent"
  }`;
}

/** 左パネルの件数。色を使わず、muted-foreground の12px等幅で添える（デザインシステムの ws-count）。 */
function Count({ value }: { value: number }) {
  if (value === 0) return null;
  return <span className="ml-auto font-num text-xs text-muted-foreground">{value}</span>;
}

export default function AppLayout({ loaderData }: Route.ComponentProps) {
  const { viewer, workopsWebUrl, arrangementCount, inspectionCount } = loaderData;
  const tenantManager = viewer.permissionSetCodes.includes("TENANT_MANAGER");
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-14 items-stretch gap-4 border-b bg-card px-4">
        <a href={`${workopsWebUrl}/`} className="flex items-center gap-2 text-lg font-bold">
          <picture>
            <source srcSet="/workops-symbol-dark.svg" media="(prefers-color-scheme: dark)" />
            <img src="/workops-symbol.svg" alt="" className="size-7" />
          </picture>
          WorkOps
        </a>
        <nav aria-label="アプリ" className="flex">
          {workopsApps(viewer.permissionSetCodes).map((app) => (
            <a key={app.path} href={`${workopsWebUrl}${app.path}`} className={appLinkClass}>
              {app.label}
            </a>
          ))}
          <a href="/" aria-current="page" className="flex items-center border-y-2 border-t-transparent border-b-primary px-3 text-sm font-bold">
            購買
          </a>
          {tenantManager && (
            <a href={`${workopsWebUrl}/users`} className={appLinkClass}>
              管理
            </a>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm text-muted-foreground">
          <span>{viewer.name}</span>
          <Form method="post" action="/logout">
            <button type="submit" className={smallButtonClass("secondary")}>
              ログアウト
            </button>
          </Form>
        </div>
      </header>
      <div className="flex flex-1 flex-col md:flex-row">
        <nav aria-label="購買の画面" className="flex overflow-x-auto border-b bg-card md:w-56 md:shrink-0 md:flex-col md:border-r md:border-b-0 md:py-4">
          <p className="mx-4 mb-2 hidden text-caption text-muted-foreground md:block">購買</p>
          <NavLink to="/arrangements" className={sideClass}>
            手配待ち
            <Count value={arrangementCount} />
          </NavLink>
          <NavLink to="/orders" className={sideClass}>
            発注
          </NavLink>
          <NavLink to="/inspections" className={sideClass}>
            検収
            <Count value={inspectionCount} />
          </NavLink>
          {viewer.isManager && (
            <NavLink to="/suppliers" className={sideClass}>
              仕入先
            </NavLink>
          )}
        </nav>
        <main className="flex-1 px-4 py-6 md:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
