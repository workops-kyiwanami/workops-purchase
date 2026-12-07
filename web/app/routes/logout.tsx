import { logout } from "~/lib/auth.server";
import { getEnv } from "~/lib/context";
import type { Route } from "./+types/logout";

export async function action({ request, context }: Route.ActionArgs) {
  return logout(request, getEnv(context));
}
