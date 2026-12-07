import { startLogin } from "~/lib/login.server";
import { getEnv } from "~/lib/context";
import type { Route } from "./+types/login";

export async function loader({ request, context }: Route.LoaderArgs) {
  return startLogin(request, getEnv(context));
}
