import { Form, redirect } from "react-router";
import { buttonClass, Card, cellClass, ErrorMessage, Field, inputClass, PageHeader, Table } from "~/components/ui";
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

export default function Suppliers({ loaderData, actionData }: Route.ComponentProps) {
  return (
    <>
      <PageHeader title="仕入先" description="仕入先の名簿です。仕入先はログインしません。" />
      <ErrorMessage message={actionData?.error} />
      <Card title="仕入先を登録する">
        <Form method="post" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="intent" value="create" />
          <Field label="名称">
            <input name="name" required maxLength={100} className={inputClass} />
          </Field>
          <Field label="登録番号" hint="T と13桁の数字">
            <input name="registrationNumber" pattern="T\d{13}" className={inputClass} />
          </Field>
          <button type="submit" className={buttonClass("primary")}>
            登録
          </button>
        </Form>
      </Card>
      <Card title="一覧">
        <Table head={["名称", "登録番号", "有効", ""]} empty={loaderData.suppliers.length ? undefined : "仕入先はまだありません。"}>
          {loaderData.suppliers.map((supplier) => (
            <tr key={supplier.id}>
              <td className={cellClass} colSpan={4}>
                <Form method="post" className="grid items-end gap-2 md:grid-cols-[2fr_2fr_auto_auto]">
                  <input type="hidden" name="intent" value="update" />
                  <input type="hidden" name="id" value={supplier.id} />
                  <label>
                    <span className="sr-only">名称</span>
                    <input name="name" required defaultValue={supplier.name} className={inputClass} />
                  </label>
                  <label>
                    <span className="sr-only">登録番号</span>
                    <input name="registrationNumber" pattern="T\d{13}" defaultValue={supplier.registrationNumber ?? ""} className={inputClass} />
                  </label>
                  <label className="flex items-center gap-1 text-sm">
                    <input type="checkbox" name="isActive" defaultChecked={supplier.isActive} className="size-4 accent-brand-600" />
                    有効
                  </label>
                  <button type="submit" className={buttonClass("secondary")}>
                    保存
                  </button>
                </Form>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
