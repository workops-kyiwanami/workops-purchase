import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";
import type { Route } from "./+types/root";
import "./app.css";

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>購買</title>
        <Meta />
        <Links />
      </head>
      <body className="min-h-screen font-sans">
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let title = "エラーが起きました";
  let detail = "時間をおいてやり直してください。";
  if (isRouteErrorResponse(error)) {
    title = error.status === 404 ? "ページが見つかりません" : title;
    detail = typeof error.data === "string" && error.data ? error.data : detail;
  }
  return (
    <main className="mx-auto max-w-xl p-10">
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="mt-3 text-stone-600">{detail}</p>
      <a href="/" className="mt-6 inline-block text-brand-700 underline">
        手配待ち一覧へ
      </a>
    </main>
  );
}
