import { createContext, type RouterContextProvider } from "react-router";

/** Cloudflare Pages の環境変数とシークレット。 */
export interface Env {
  API_BASE_URL: string;
  COGNITO_DOMAIN_BASE_URL: string;
  COGNITO_CLIENT_ID: string;
  COGNITO_CLIENT_SECRET: string;
  SESSION_SECRET: string;
  /** WorkOps の URL。共通ヘッダーの申請・資産・管理のリンクに使う。 */
  WORKOPS_WEB_URL: string;
}

export const envContext = createContext<Env>();

/** ログイン済みの利用者のアクセストークン。認証のミドルウェアが入れる。 */
export const accessTokenContext = createContext<string>();

export function getEnv(context: Readonly<RouterContextProvider>): Env {
  return context.get(envContext);
}
