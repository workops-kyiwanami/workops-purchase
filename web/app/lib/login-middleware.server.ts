import type { MiddlewareFunction } from "react-router";
import { requireLogin } from "./login.server";
import { accessTokenContext, getEnv } from "./context";

/** ログインを求め、アクセストークンを context に入れる。トークンを取り直したら Cookie を書き直す。 */
export const loginMiddleware: MiddlewareFunction<Response> = async ({ request, context }, next) => {
  const authentication = await requireLogin(request, getEnv(context));
  context.set(accessTokenContext, authentication.accessToken);
  const response = await next();
  if (authentication.setCookie) response.headers.append("Set-Cookie", authentication.setCookie);
  return response;
};
