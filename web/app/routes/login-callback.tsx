import { finishLogin } from "~/lib/login.server";
import { getEnv } from "~/lib/context";
import type { Route } from "./+types/login-callback";

export async function loader({ request, context }: Route.LoaderArgs) {
  return finishLogin(request, getEnv(context));
}
