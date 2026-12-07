import { useRouteLoaderData } from "react-router";
import type { loader } from "~/routes/app-layout";

/** ログイン中の利用者。購買管理者だけの操作の出し分けに使う。 */
export function useViewer() {
  const data = useRouteLoaderData<typeof loader>("routes/app-layout");
  if (!data) throw new Error("app-layout の loader が動いていません。");
  return data.viewer;
}
