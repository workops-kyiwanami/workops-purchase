import { finishLogin } from "~/lib/auth.server";
import { getEnv } from "~/lib/context";
import type { Route } from "./+types/auth-callback";

export async function loader({ request, context }: Route.LoaderArgs) {
  return finishLogin(request, getEnv(context));
}
