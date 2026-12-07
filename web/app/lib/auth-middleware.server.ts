import type { MiddlewareFunction } from "react-router";
import { requireAuth } from "./auth.server";
import { accessTokenContext, getEnv } from "./context";

/** ログインを求め、アクセストークンを context に入れる。トークンを取り直したら Cookie を書き直す。 */
export const authMiddleware: MiddlewareFunction<Response> = async ({ request, context }, next) => {
  const auth = await requireAuth(request, getEnv(context));
  context.set(accessTokenContext, auth.accessToken);
  const response = await next();
  if (auth.setCookie) response.headers.append("Set-Cookie", auth.setCookie);
  return response;
};
