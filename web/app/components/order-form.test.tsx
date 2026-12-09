import { fireEvent, render, screen } from "@testing-library/react";
import { createRoutesStub } from "react-router";
import { describe, expect, it } from "vitest";
import { OrderForm } from "./order-form";
import { StatusBadge } from "./status-badge";

function renderForm() {
  const Stub = createRoutesStub([
    {
      path: "/",
      Component: () => (
        <OrderForm
          mode="edit"
          suppliers={[{ id: "1", name: "青葉商事" }]}
          requests={[{ id: "10", requestId: "501", title: "ノートPC購入申請" }]}
          defaultLines={[{ arrangementRequestId: "10", itemName: "ノートPC", quantity: 2, unitPrice: 999, taxCategory: "STANDARD" }]}
          cancelTo="/orders/1"
        />
      ),
    },
  ]);
  return render(<Stub initialEntries={["/"]} />);
}

describe("発注の入力（P-03）", () => {
  it("税率ごとに切り捨てた税込の合計を見せ、行を追加すると合計が変わる", () => {
    renderForm();
    expect(screen.getByText("¥2,197")).toBeTruthy(); // 1,998円 + 消費税199円

    fireEvent.click(screen.getByRole("button", { name: "行を追加" }));
    const prices = screen.getAllByLabelText("単価（円）");
    fireEvent.change(prices[1], { target: { value: "100" } });
    expect(screen.getByText("¥2,307")).toBeTruthy(); // 2,098円 + 消費税209円
  });

  it("編集では理由の入力を求める", () => {
    renderForm();
    expect(screen.getByLabelText(/理由/)).toHaveProperty("required", true);
  });
});

describe("発注の状態", () => {
  it("状態を日本語で見せる", () => {
    render(<StatusBadge status="ORDERED" />);
    expect(screen.getByText("発注済")).toBeTruthy();
  });
});
