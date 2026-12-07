import { startLogin } from "~/lib/auth.server";
import { getEnv } from "~/lib/context";
import type { Route } from "./+types/login";

export async function loader({ request, context }: Route.LoaderArgs) {
  return startLogin(request, getEnv(context));
}
