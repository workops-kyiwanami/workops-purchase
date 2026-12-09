import { redirect } from "react-router";
import type { Env } from "./context";
import { decrypt, encrypt, randomToken, sha256Base64Url } from "./crypto.server";

// Cognito の認可コードフロー（PKCE つき）。トークンは暗号化した Cookie に入れる。
const SESSION_COOKIE = "__purchase_session";
const LOGIN_COOKIE = "__purchase_login";
const REFRESH_MARGIN_SECONDS = 60;

export interface Session {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

interface LoginState {
  state: string;
  codeVerifier: string;
  returnTo: string;
}

export interface Authentication {
  accessToken: string;
  setCookie?: string;
}

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("Cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return undefined;
}

function cookie(name: string, value: string, maxAge: number): string {
  return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

function callbackUrl(request: Request): string {
  return new URL("/login/callback", request.url).toString();
}

/** 戻り先は同じサイトのパスだけにする（外部への転送を防ぐ）。 */
export function safeReturnTo(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

/** 手元には Cognito がないため、ログインを飛ばす。購買 api も development では決まった利用者として扱う。 */
function isLocalLogin(env: Env): boolean {
  return env.LOCAL_LOGIN === "1";
}

const LOCAL_ACCESS_TOKEN = "local";

export async function startLogin(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (isLocalLogin(env)) return redirect(safeReturnTo(url.searchParams.get("returnTo")));
  const login: LoginState = {
    state: randomToken(),
    codeVerifier: randomToken(),
    returnTo: safeReturnTo(url.searchParams.get("returnTo")),
  };
  const authorize = new URL("/oauth2/authorize", env.COGNITO_DOMAIN_BASE_URL);
  authorize.search = new URLSearchParams({
    response_type: "code",
    client_id: env.COGNITO_CLIENT_ID,
    redirect_uri: callbackUrl(request),
    scope: "openid email",
    state: login.state,
    code_challenge: await sha256Base64Url(login.codeVerifier),
    code_challenge_method: "S256",
  }).toString();
  return redirect(authorize.toString(), {
    headers: { "Set-Cookie": cookie(LOGIN_COOKIE, await encrypt(login, env.SESSION_SECRET), 3600) },
  });
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

/** Cognito のトークンエンドポイントを呼ぶ。失敗したら null。 */
async function tokenRequest(env: Env, body: Record<string, string>): Promise<TokenResponse | null> {
  const response = await fetch(new URL("/oauth2/token", env.COGNITO_DOMAIN_BASE_URL), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${btoa(`${env.COGNITO_CLIENT_ID}:${env.COGNITO_CLIENT_SECRET}`)}`,
    },
    body: new URLSearchParams(body),
  });
  if (!response.ok) return null;
  return (await response.json()) as TokenResponse;
}

function expiresAt(token: TokenResponse): number {
  return Math.floor(Date.now() / 1000) + token.expires_in;
}

export async function finishLogin(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const raw = readCookie(request, LOGIN_COOKIE);
  const login = raw ? await decrypt<LoginState>(raw, env.SESSION_SECRET) : null;
  const code = url.searchParams.get("code");
  // ログインの開始から時間がたって控えが切れたときは、ログインをやり直させる。
  if (!login || !code || url.searchParams.get("state") !== login.state) {
    throw redirect("/login");
  }
  const token = await tokenRequest(env, {
    grant_type: "authorization_code",
    code,
    redirect_uri: callbackUrl(request),
    code_verifier: login.codeVerifier,
  });
  if (!token?.refresh_token) throw new Response("ログインに失敗しました。", { status: 400 });
  const session = { accessToken: token.access_token, refreshToken: token.refresh_token, expiresAt: expiresAt(token) };

  const headers = new Headers();
  headers.append("Set-Cookie", await sessionCookie(session, env));
  headers.append("Set-Cookie", cookie(LOGIN_COOKIE, "", 0));
  return redirect(login.returnTo, { headers });
}

async function sessionCookie(session: Session, env: Env): Promise<string> {
  return cookie(SESSION_COOKIE, await encrypt(session, env.SESSION_SECRET), 60 * 60 * 24 * 30);
}

export function needsRefresh(session: Session, nowSeconds: number): boolean {
  return session.expiresAt - REFRESH_MARGIN_SECONDS <= nowSeconds;
}

/** ログインしていなければログインへ転送する。期限が近ければリフレッシュトークンで取り直す。 */
export async function requireLogin(request: Request, env: Env): Promise<Authentication> {
  if (isLocalLogin(env)) return { accessToken: LOCAL_ACCESS_TOKEN };
  const url = new URL(request.url);
  const toLogin = () => redirect(`/login?returnTo=${encodeURIComponent(url.pathname + url.search)}`);
  const raw = readCookie(request, SESSION_COOKIE);
  const session = raw ? await decrypt<Session>(raw, env.SESSION_SECRET) : null;
  if (!session) throw toLogin();
  if (!needsRefresh(session, Math.floor(Date.now() / 1000))) return { accessToken: session.accessToken };

  // Cognito はリフレッシュでは新しいリフレッシュトークンを返さないため、元のものを使い続ける。
  const token = await tokenRequest(env, { grant_type: "refresh_token", refresh_token: session.refreshToken });
  if (!token) throw toLogin();
  const refreshed = { accessToken: token.access_token, refreshToken: session.refreshToken, expiresAt: expiresAt(token) };
  return { accessToken: refreshed.accessToken, setCookie: await sessionCookie(refreshed, env) };
}

export function logout(request: Request, env: Env): Response {
  if (isLocalLogin(env)) return redirect("/");
  const logoutUrl = new URL("/logout", env.COGNITO_DOMAIN_BASE_URL);
  logoutUrl.search = new URLSearchParams({
    client_id: env.COGNITO_CLIENT_ID,
    logout_uri: new URL("/login", request.url).toString(),
  }).toString();
  return redirect(logoutUrl.toString(), { headers: { "Set-Cookie": cookie(SESSION_COOKIE, "", 0) } });
}
