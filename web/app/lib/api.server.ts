import { ClientError, GraphQLClient } from "graphql-request";
import type { RouterContextProvider } from "react-router";
import { accessTokenContext, getEnv } from "./context";

/** 利用者のアクセストークンで購買 API を呼ぶ GraphQL クライアント。 */
export function apiClient(context: Readonly<RouterContextProvider>): GraphQLClient {
  return new GraphQLClient(`${getEnv(context).API_BASE_URL}/graphql`, {
    headers: { Authorization: `Bearer ${context.get(accessTokenContext)}` },
    fetch: (input, init) => fetch(input, init),
  });
}

/** 購買 API のファイル（発注書 PDF・見積書）を、利用者のトークンで中継する。 */
export function apiFetch(context: Readonly<RouterContextProvider>, path: string, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${context.get(accessTokenContext)}`);
  return fetch(`${getEnv(context).API_BASE_URL}${path}`, { ...init, headers });
}

/** ミューテーションの業務エラーを、画面に出すメッセージにする。 */
export async function mutate<T>(run: () => Promise<T>): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    return { ok: true, data: await run() };
  } catch (error) {
    if (error instanceof ClientError) {
      if (error.response.status === 401) throw new Response("購買の権限がありません。", { status: 403 });
      const message = error.response.errors?.map((graphqlError) => graphqlError.message).join("\n");
      if (message) return { ok: false, error: message };
    }
    throw error;
  }
}
