import { createPagesFunctionHandler } from "@react-router/cloudflare";
import { RouterContextProvider, type ServerBuild } from "react-router";
// @ts-expect-error The server build exists only after `react-router build`.
import * as serverBuild from "../build/server";
import type { Env, envContext as EnvContext } from "../app/lib/context";

const build = serverBuild as unknown as ServerBuild;
// The routes read env through the context key bundled in the server build, so use that same key.
const envContext = (build.entry.module as unknown as { envContext: typeof EnvContext }).envContext;

// Cloudflare Pages Functions で、すべてのページを SSR する。
export const onRequest = createPagesFunctionHandler<Env>({
  build,
  getLoadContext: ({ context }) => {
    const routerContext = new RouterContextProvider();
    routerContext.set(envContext, context.cloudflare.env);
    return routerContext;
  },
});
