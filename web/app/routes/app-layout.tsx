import { Form, NavLink, Outlet } from "react-router";
import { graphql } from "~/gql";
import { apiClient } from "~/lib/api.server";
import { authMiddleware } from "~/lib/auth-middleware.server";
import type { Route } from "./+types/app-layout";

export const middleware: Route.MiddlewareFunction[] = [authMiddleware];

const ViewerQuery = graphql(`
  query Viewer {
    viewer {
      name
      isManager
    }
  }
`);

export async function loader({ context }: Route.LoaderArgs) {
  const { viewer } = await apiClient(context).request(ViewerQuery);
  return { viewer };
}

const navItems = [
  { to: "/arrangements", label: "手配待ち" },
  { to: "/orders", label: "発注" },
  { to: "/inspections", label: "検収" },
];

function navClass({ isActive }: { isActive: boolean }) {
  return `block rounded-md px-3 py-2 text-sm ${isActive ? "bg-brand-50 font-semibold text-brand-700" : "text-stone-700 hover:bg-stone-100"}`;
}

export default function AppLayout({ loaderData }: Route.ComponentProps) {
  const { viewer } = loaderData;
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-stone-200 bg-white md:w-56 md:border-b-0 md:border-r">
        <div className="px-4 py-4">
          <p className="text-lg font-bold text-brand-700">購買</p>
          <p className="text-xs text-stone-500">WorkOps Platform</p>
        </div>
        <nav aria-label="メニュー" className="flex gap-1 px-2 pb-3 md:block md:space-y-1">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} className={navClass}>
              {item.label}
            </NavLink>
          ))}
          {viewer.isManager && (
            <NavLink to="/suppliers" className={navClass}>
              仕入先
            </NavLink>
          )}
        </nav>
        <div className="border-t border-stone-200 px-4 py-3 text-xs text-stone-600">
          <p>
            {viewer.name}（{viewer.isManager ? "購買管理者" : "購買担当"}）
          </p>
          <Form method="post" action="/logout" className="mt-2">
            <button type="submit" className="text-brand-700 underline">
              ログアウト
            </button>
          </Form>
        </div>
      </aside>
      <main className="flex-1 px-4 py-6 md:px-8">
        <Outlet />
      </main>
    </div>
  );
}
