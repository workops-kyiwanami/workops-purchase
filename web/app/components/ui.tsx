import { useId, useRef, type ReactNode } from "react";

/**
 * ページの見出し。上にパンくず、見出しの横に状態のバッジや件数、右端に操作を置く（デザインシステムの PageHeader）。
 * 説明は見出しの下に置く。
 */
export function PageHeader({
  title,
  description,
  actions,
  breadcrumb,
  badges,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  breadcrumb?: ReactNode;
  badges?: ReactNode;
}) {
  return (
    <header className="mb-6">
      {breadcrumb && <nav className="mb-1 text-caption text-muted-foreground [&_a]:text-muted-foreground [&_a]:underline">{breadcrumb}</nav>}
      <div className="flex flex-wrap items-end gap-3">
        <h1 className="text-2xl/[34px] font-bold">{title}</h1>
        {badges && <div className="flex items-center gap-2 pb-1">{badges}</div>}
        {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {description && <p className="mt-1 text-muted-foreground">{description}</p>}
    </header>
  );
}

/** 見出しの横に置く件数（例：1件）。 */
export function Count({ children }: { children: ReactNode }) {
  return <span className="font-num text-xs text-muted-foreground">{children}</span>;
}

export function Card({ title, children, actions }: { title?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="mb-6 rounded-md border bg-card">
      {(title || actions) && (
        <div className="flex items-center justify-between gap-3 border-b-3 border-double border-rule px-4 py-3">
          {title && <h2 className="font-bold">{title}</h2>}
          {actions}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

const buttonStyles = {
  primary: "bg-primary text-primary-foreground hover:bg-selected-foreground",
  secondary: "border border-input bg-card text-foreground hover:bg-accent",
  danger: "border border-input bg-card text-destructive hover:bg-destructive-subtle",
  destructive: "bg-destructive text-destructive-foreground",
  ghost: "text-foreground hover:bg-accent",
} as const;

const buttonBase =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50";

/** デザインシステムの Button（高さ40px）。primary は1画面に1つ。danger は取り消せない操作の入口、destructive は確認ダイアログの確定。 */
export function buttonClass(kind: keyof typeof buttonStyles): string {
  return `${buttonBase} h-10 px-4 text-sm ${buttonStyles[kind]}`;
}

/** 行の中やヘッダーに置く小さい Button（高さ32px）。 */
export function smallButtonClass(kind: keyof typeof buttonStyles): string {
  return `${buttonBase} h-8 px-3 text-caption ${buttonStyles[kind]}`;
}

export const inputClass =
  "h-10 w-full rounded-sm border border-input bg-card px-3 text-body focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** ファイルの選択。選ぶボタンは outline の Button と同じ見た目にする（Tailwind の file: で整える）。 */
export const fileInputClass =
  "block w-full text-sm text-muted-foreground file:mr-3 file:inline-flex file:h-10 file:cursor-pointer file:rounded-sm file:border file:border-input file:bg-card file:px-4 file:text-sm file:font-bold file:text-foreground hover:file:bg-accent";

/** ラベルつきの入力欄。required で「必須」を添える。 */
export function Field({ label, children, hint, required }: { label: string; children: ReactNode; hint?: string; required?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm">
        {label}
        {required && <span className="ml-2 text-xs text-muted-foreground">必須</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

/** フォームの下の操作。右寄せで、やめる・確定の順に並べる。 */
export function FormFooter({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap justify-end gap-2 border-t pt-4">{children}</div>;
}

/** 操作の結果を知らせる通知。ヘッダーの下の右上に出す。 */
export function Toast({ title, description }: { title: string; description?: string }) {
  return (
    <div role="status" className="fixed top-18 right-4 z-10 w-95 max-w-[calc(100%-2rem)] rounded-md bg-card px-4 py-3 text-sm shadow-panel">
      <b className="block">{title}</b>
      {description && <p className="text-muted-foreground">{description}</p>}
    </div>
  );
}

export function ErrorMessage({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mb-4 whitespace-pre-line rounded-md bg-destructive-subtle px-4 py-3 text-sm text-destructive">
      {message}
    </p>
  );
}

/** 表。numeric に数値の列（金額・数量・日付）の位置を渡すと、見出しも右寄せにし、縦の桁罫を引く。 */
export function Table({ head, children, empty, numeric }: { head: string[]; children: ReactNode; empty?: string; numeric?: number[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr>
            {head.map((heading, index) => (
              <th
                key={`${index}-${heading}`}
                scope="col"
                className={`whitespace-nowrap border-b-3 border-double border-rule bg-muted px-4 py-2 text-caption font-normal text-muted-foreground ${numeric?.includes(index) ? "border-l text-right" : ""}`}
              >
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">{children}</tbody>
      </table>
      {empty && <p className="px-4 py-8 text-center text-muted-foreground">{empty}</p>}
    </div>
  );
}

export const cellClass = "px-4 py-3 align-top";
export const numberCellClass = "border-l px-4 py-3 text-right font-num tabular-nums align-top";

/**
 * 取り消せない操作の前に開く確認ダイアログ。ブラウザ標準の dialog を showModal で開く。
 * children にフォームの中身（hidden の intent や理由の入力欄）と確定ボタンを渡す。
 */
export function ConfirmDialog({
  trigger,
  title,
  description,
  children,
}: {
  trigger: (open: () => void) => ReactNode;
  title: string;
  description?: string;
  children: (close: () => void) => ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const open = () => dialogRef.current?.showModal();
  const close = () => dialogRef.current?.close();
  return (
    <>
      {trigger(open)}
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="m-auto w-110 max-w-[calc(100%-2rem)] rounded-md bg-card p-6 text-foreground shadow-panel backdrop:bg-black/50"
      >
        <h2 id={titleId} className="text-lg font-bold">{title}</h2>
        {description && <p className="mt-2">{description}</p>}
        <div className="mt-4">{children(close)}</div>
      </dialog>
    </>
  );
}

const badgeTones = {
  neutral: "bg-muted text-muted-foreground font-bold",
  info: "bg-info-subtle text-info font-bold",
  success: "bg-success-subtle text-success font-bold",
  warning: "bg-warning-subtle text-warning font-bold",
  danger: "bg-destructive-subtle text-destructive font-bold",
  closed: "border border-input text-muted-foreground",
} as const;

/** デザインシステムの StatusBadge の見た目。状態から tone を決める対応表は、使う側で1か所にまとめる。 */
export function Badge({ tone, children }: { tone: keyof typeof badgeTones; children: ReactNode }) {
  return <span className={`inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-sm px-2 text-xs ${badgeTones[tone]}`}>{children}</span>;
}
