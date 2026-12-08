require "rails_helper"

RSpec.describe "発注" do
  let(:staff) { create(:user) }
  let(:manager) { create(:user, :manager) }
  let(:supplier) { create(:supplier) }
  let(:request_a) { create(:arrangement_request) }

  let(:create_mutation) do
    <<~GRAPHQL
      mutation($supplierId: ID!, $lines: [PurchaseOrderLineInput!]!) {
        createPurchaseOrder(supplierId: $supplierId, quoteAmount: 495000, lines: $lines) {
          id status version total taxSummary { taxCategory tax } versions { version reason operatorName }
        }
      }
    GRAPHQL
  end

  def line(request, quantity: 3, unit_price: 150_000, tax: "STANDARD")
    { arrangementRequestId: request.id, itemName: "ノートPC", quantity: quantity, unitPrice: unit_price, taxCategory: tax }
  end

  it "購買担当が発注を作ると、第1版が残り、税は税率ごとに切り捨てる" do
    body = graphql(staff, create_mutation, supplierId: supplier.id,
                                           lines: [ line(request_a, quantity: 1, unit_price: 999), line(request_a, quantity: 1, unit_price: 1_001, tax: "REDUCED") ])
    order = body.dig("data", "createPurchaseOrder")

    expect(order).to include("status" => "DRAFT", "version" => 1, "total" => 2_000 + 99 + 80)
    expect(order["taxSummary"]).to contain_exactly({ "taxCategory" => "STANDARD", "tax" => 99 }, { "taxCategory" => "REDUCED", "tax" => 80 })
    expect(order["versions"]).to eq([ { "version" => 1, "reason" => "作成", "operatorName" => staff.name } ])
  end

  it "手配待ち一覧から、発注の明細に載った申請が消える" do
    request_a
    query = "{ arrangementRequests { id } arrangementRequestCount }"
    expect(graphql(staff, query, {})["data"]).to include("arrangementRequestCount" => 1)
    expect(graphql(staff, query, {}).dig("data", "arrangementRequests").size).to eq(1)

    graphql(staff, create_mutation, supplierId: supplier.id, lines: [ line(request_a) ])
    expect(graphql(staff, query, {})["data"]).to eq("arrangementRequests" => [], "arrangementRequestCount" => 0)
  end

  it "変更は理由が要り、版が上がる" do
    order = create(:purchase_order, supplier: supplier, arrangement_request: request_a)
    mutation = <<~GRAPHQL
      mutation($id: ID!, $supplierId: ID!, $lines: [PurchaseOrderLineInput!]!, $reason: String!) {
        updatePurchaseOrder(id: $id, supplierId: $supplierId, lines: $lines, reason: $reason) { version versions { reason } }
      }
    GRAPHQL

    blank = graphql(staff, mutation, id: order.id, supplierId: supplier.id, lines: [ line(request_a) ], reason: "")
    expect(blank["errors"].first["message"]).to eq("変更の理由を入力してください。")

    updated = graphql(staff, mutation, id: order.id, supplierId: supplier.id, lines: [ line(request_a, quantity: 5) ],
                                       reason: "数量の訂正")
    expect(updated.dig("data", "updatePurchaseOrder", "version")).to eq(2)
    expect(updated.dig("data", "updatePurchaseOrder", "versions").last).to eq("reason" => "数量の訂正")
  end

  it "発注すると、申請の購買状況を知らせるジョブを積む" do
    order = create(:purchase_order, supplier: supplier, arrangement_request: request_a)

    expect do
      graphql(staff, "mutation($id: ID!) { placePurchaseOrder(id: $id) { status } }", id: order.id)
    end.to have_enqueued_job(NotifyPurchaseStatusJob).with(request_a.id)
    expect(order.reload.status).to eq(PurchaseOrder::ORDERED)
  end

  describe "取消" do
    let(:mutation) { "mutation($id: ID!, $reason: String!) { cancelPurchaseOrder(id: $id, reason: $reason) { status lines { closedQuantity receivedQuantity } } }" }
    let(:order) { create(:purchase_order, :ordered, supplier: supplier, arrangement_request: request_a, quantity: 3) }

    it "購買担当はできない" do
      body = graphql(staff, mutation, id: order.id, reason: "不要になった")
      expect(body["errors"].first["message"]).to eq("この操作の権限がありません。")
    end

    it "購買管理者は、未入荷の分だけを打ち切る" do
      order.lines.first.receipts.create!(company_id: 1, quantity: 1, received_on: Date.current, operator: staff, created_at: Time.current)
      body = graphql(manager, mutation, id: order.id, reason: "不要になった")

      expect(body.dig("data", "cancelPurchaseOrder")).to eq("status" => "CANCELLED",
                                                            "lines" => [ { "closedQuantity" => 2, "receivedQuantity" => 1 } ])
      expect(order.events.last).to have_attributes(kind: "cancel", reason: "不要になった", operator: manager)
    end
  end

  it "他社の発注は見えない" do
    other = create(:purchase_order, company_id: 2, supplier: create(:supplier, company_id: 2),
                                    arrangement_request: create(:arrangement_request, company_id: 2))
    body = graphql(staff, "query($id: ID!) { purchaseOrder(id: $id) { id } }", id: other.id)
    expect(body.dig("data", "purchaseOrder")).to be_nil
  end

  it "他社の申請を明細にできない" do
    others = create(:arrangement_request, company_id: 2)
    body = graphql(staff, create_mutation, supplierId: supplier.id, lines: [ line(others) ])
    expect(body["errors"].first["message"]).to eq("申請が見つかりません。")
  end
end
