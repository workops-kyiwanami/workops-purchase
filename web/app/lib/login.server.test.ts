import { describe, expect, it } from "vitest";
import { needsRefresh, safeReturnTo } from "./login.server";
import { decrypt, encrypt } from "./crypto.server";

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
