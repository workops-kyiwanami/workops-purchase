import { apiFetch } from "~/lib/api.server";
import { requireAuth } from "~/lib/auth.server";
import { accessTokenContext, getEnv } from "~/lib/context";
import type { Route } from "./+types/order-quote-file";

// 購買 API のファイルを、利用者のトークンで中継してダウンロードさせる。
export async function loader({ request, params, context }: Route.LoaderArgs) {
  const auth = await requireAuth(request, getEnv(context));
  context.set(accessTokenContext, auth.accessToken);
  const upstream = await apiFetch(context, `/purchase_orders/${encodeURIComponent(params.id)}/quote_file`);
  if (!upstream.ok) throw new Response("ファイルが見つかりません。", { status: upstream.status === 401 ? 403 : 404 });

  const headers = new Headers();
  for (const name of ["Content-Type", "Content-Disposition"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (auth.setCookie) headers.append("Set-Cookie", auth.setCookie);
  return new Response(upstream.body, { headers });
}
