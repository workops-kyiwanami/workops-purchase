import { describe, expect, it } from "vitest";
import { needsRefresh, requireLogin, safeReturnTo } from "./login.server";
import { decrypt, encrypt } from "./crypto.server";
import type { Env } from "./context";

describe("ログインのセッション", () => {
  it("Cookie の値は暗号化され、同じ鍵でだけ戻せる", async () => {
    const value = await encrypt({ accessToken: "token" }, "secret-a");
    expect(value).not.toContain("token");
    expect(await decrypt(value, "secret-a")).toEqual({ accessToken: "token" });
    expect(await decrypt(value, "secret-b")).toBeNull();
    expect(await decrypt(`${value}x`, "secret-a")).toBeNull();
  });

  it("期限の1分前からトークンを取り直す", () => {
    const session = { accessToken: "a", refreshToken: "r", expiresAt: 1_000 };
    expect(needsRefresh(session, 939)).toBe(false);
    expect(needsRefresh(session, 940)).toBe(true);
  });

  it("ログイン後の戻り先は同じサイトのパスだけ", () => {
    expect(safeReturnTo("/orders/1")).toBe("/orders/1");
    expect(safeReturnTo("//evil.example")).toBe("/");
    expect(safeReturnTo("https://evil.example")).toBe("/");
    expect(safeReturnTo(null)).toBe("/");
  });
});

describe("手元のログイン", () => {
  const env: Env = {
    API_BASE_URL: "http://localhost:3000",
    COGNITO_DOMAIN_BASE_URL: "https://auth.example.test",
    COGNITO_CLIENT_ID: "client",
    COGNITO_CLIENT_SECRET: "secret",
    SESSION_SECRET: "session-secret",
    WORKOPS_WEB_URL: "http://localhost:8080",
  };
  const request = new Request("http://localhost:8788/orders/1");

  it("LOCAL_LOGIN が 1 なら、ログインへ転送せずにトークンを返す", async () => {
    await expect(requireLogin(request, { ...env, LOCAL_LOGIN: "1" })).resolves.toEqual({ accessToken: "local" });
  });

  it("LOCAL_LOGIN がなければ、ログインへ転送する", async () => {
    const response = await requireLogin(request, env).catch((thrown: unknown) => thrown);
    expect(response).toBeInstanceOf(Response);
    expect((response as Response).headers.get("Location")).toBe("/login?returnTo=%2Forders%2F1");
  });
});
