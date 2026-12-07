import { apiFetch } from "~/lib/api.server";
import { requireLogin } from "~/lib/login.server";
import { accessTokenContext, getEnv } from "~/lib/context";
import type { Route } from "./+types/order-quote-file";

// 購買 API のファイルを、利用者のトークンで中継してダウンロードさせる。
export async function loader({ request, params, context }: Route.LoaderArgs) {
  const authentication = await requireLogin(request, getEnv(context));
  context.set(accessTokenContext, authentication.accessToken);
  const upstream = await apiFetch(context, `/purchase_orders/${encodeURIComponent(params.id)}/quote_file`, {});
  if (!upstream.ok) throw new Response("ファイルが見つかりません。", { status: upstream.status === 401 ? 403 : 404 });

  const headers = new Headers();
  for (const name of ["Content-Type", "Content-Disposition"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (authentication.setCookie) headers.append("Set-Cookie", authentication.setCookie);
  return new Response(upstream.body, { headers });
}
