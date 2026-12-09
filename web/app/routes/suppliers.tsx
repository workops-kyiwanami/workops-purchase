import { Form, redirect } from "react-router";
import { Badge, buttonClass, Card, cellClass, ConfirmDialog, ErrorMessage, Field, inputClass, PageHeader, Table } from "~/components/ui";
import { graphql } from "~/gql";
import { apiClient, mutate } from "~/lib/api.server";
import type { Route } from "./+types/suppliers";

// P-07 仕入先一覧・登録・編集。購買管理者だけ。
const SuppliersQuery = graphql(`
  query Suppliers {
    viewer {
      isManager
    }
    suppliers {
      id
      name
      registrationNumber
      isActive
    }
  }
`);

const CreateSupplierMutation = graphql(`
  mutation CreateSupplier($name: String!, $registrationNumber: String) {
    createSupplier(name: $name, registrationNumber: $registrationNumber) {
      id
    }
  }
`);

const UpdateSupplierMutation = graphql(`
  mutation UpdateSupplier($id: ID!, $name: String!, $registrationNumber: String, $isActive: Boolean!) {
    updateSupplier(id: $id, name: $name, registrationNumber: $registrationNumber, isActive: $isActive) {
      id
    }
  }
`);

export async function loader({ context }: Route.LoaderArgs) {
  const data = await apiClient(context).request(SuppliersQuery);
  if (!data.viewer.isManager) throw new Response("仕入先の管理は購買管理者だけが行えます。", { status: 403 });
  return { suppliers: data.suppliers };
}

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const name = String(form.get("name") ?? "").trim();
  const registrationNumber = String(form.get("registrationNumber") ?? "").trim() || null;
  const client = apiClient(context);
  const result =
    form.get("intent") === "update"
      ? await mutate(() =>
          client.request(UpdateSupplierMutation, {
            id: String(form.get("id")),
            name,
            registrationNumber,
            isActive: form.get("isActive") === "on",
          }),
        )
      : await mutate(() => client.request(CreateSupplierMutation, { name, registrationNumber }));
  // 保存できたら画面を読み直し、登録欄を空に戻す。
  return result.ok ? redirect("/suppliers") : { error: result.error };
}

type Supplier = Route.ComponentProps["loaderData"]["suppliers"][number];

/** 仕入先の登録・編集のダイアログ。supplier を渡すと編集になる。 */
function SupplierDialog({ supplier }: { supplier?: Supplier }) {
  return (
    <ConfirmDialog
      title={supplier ? "仕入先を編集" : "仕入先を登録"}
      trigger={(open) =>
        supplier ? (
          <button type="button" onClick={open} className="text-left font-normal text-primary hover:underline">
            {supplier.name}
          </button>
        ) : (
          <button type="button" onClick={open} className={buttonClass("primary")}>
            仕入先を登録
          </button>
        )
      }
    >
      {(close) => (
        <Form method="post" onSubmit={close} className="space-y-4">
          <input type="hidden" name="intent" value={supplier ? "update" : "create"} />
          {supplier && <input type="hidden" name="id" value={supplier.id} />}
          <Field label="名称" required>
            <input name="name" required maxLength={100} defaultValue={supplier?.name} className={inputClass} />
          </Field>
          <Field label="登録番号" hint="適格請求書発行事業者の登録番号です。任意です。">
            <input
              name="registrationNumber"
              pattern="T\d{13}"
              placeholder="T と13桁の数字"
              defaultValue={supplier?.registrationNumber ?? ""}
              className={`${inputClass} font-num`}
            />
          </Field>
          {supplier && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="isActive" defaultChecked={supplier.isActive} className="size-4 accent-primary" />
              有効（外すと、発注の作成で選べなくなります）
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={close} className={buttonClass("secondary")}>
              やめる
            </button>
            <button type="submit" className={buttonClass("primary")}>
              {supplier ? "保存" : "登録"}
            </button>
          </div>
        </Form>
      )}
    </ConfirmDialog>
  );
}

export default function Suppliers({ loaderData, actionData }: Route.ComponentProps) {
  return (
    <>
      <PageHeader title="仕入先" description="仕入先の名簿です。仕入先はログインしません。" actions={<SupplierDialog />} />
      <ErrorMessage message={actionData?.error} />
      <Card>
        <Table head={["名称", "登録番号", "状態"]} empty={loaderData.suppliers.length ? undefined : "仕入先はまだありません。"}>
          {loaderData.suppliers.map((supplier) => (
            <tr key={supplier.id} className={supplier.isActive ? undefined : "text-muted-foreground"}>
              <td className={cellClass}>
                <SupplierDialog supplier={supplier} />
              </td>
              <td className={`${cellClass} font-num`}>{supplier.registrationNumber ?? "—"}</td>
              <td className={cellClass}>
                {supplier.isActive ? <Badge tone="success">有効</Badge> : <Badge tone="closed">無効</Badge>}
              </td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
