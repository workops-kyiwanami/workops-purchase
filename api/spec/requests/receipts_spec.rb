require "rails_helper"

RSpec.describe "入荷と検収" do
  let(:staff) { create(:user) }
  let(:manager) { create(:user, :manager) }
  let(:request_a) { create(:arrangement_request) }
  let(:order) { create(:purchase_order, :ordered, arrangement_request: request_a, quantity: 3) }
  let(:line_id) { order.lines.first.id }
  let(:record) do
    <<~GRAPHQL
      mutation($id: ID!, $receipts: [ReceiptInput!]!) {
        recordReceipts(purchaseOrderId: $id, receipts: $receipts, receivedOn: "2026-12-07") {
          status lines { receivedQuantity remainingQuantity } receipts { id quantity }
        }
      }
    GRAPHQL
  end

  it "分納で入り、全量そろうと発注が完了する" do
    first = graphql(staff, record, id: order.id, receipts: [ { lineId: line_id, quantity: 2 } ])
    expect(first.dig("data", "recordReceipts")).to include("status" => "ORDERED",
                                                         "lines" => [ { "receivedQuantity" => 2, "remainingQuantity" => 1 } ])

    second = graphql(staff, record, id: order.id, receipts: [ { lineId: line_id, quantity: 1 } ])
    expect(second.dig("data", "recordReceipts", "status")).to eq("COMPLETED")
  end

  it "残りを超える入荷は拒む" do
    body = graphql(staff, record, id: order.id, receipts: [ { lineId: line_id, quantity: 4 } ])
    expect(body["errors"].first["message"]).to eq("ノートPC の入荷数が残りの数量を超えています。")
  end

  it "一括入荷で残りを全部入れる" do
    body = graphql(staff, 'mutation($id: ID!) { receiveAllRemaining(purchaseOrderId: $id, receivedOn: "2026-12-07") { status } }',
                   id: order.id)
    expect(body.dig("data", "receiveAllRemaining", "status")).to eq("COMPLETED")
  end

  it "納入完了で、残りを待たずに締める" do
    graphql(staff, record, id: order.id, receipts: [ { lineId: line_id, quantity: 1 } ])
    body = graphql(staff, 'mutation($id: ID!) { completeDelivery(id: $id, reason: "残りは不要") { status lines { closedQuantity } } }',
                   id: order.id)
    expect(body.dig("data", "completeDelivery")).to eq("status" => "COMPLETED", "lines" => [ { "closedQuantity" => 2 } ])
  end

  describe "逆記録" do
    let(:mutation) { "mutation($id: ID!) { reverseReceipt(receiptId: $id, reason: \"返品\") { isReversed } }" }

    it "購買管理者が打ち消すと、完了した発注が発注済に戻る" do
      graphql(staff, record, id: order.id, receipts: [ { lineId: line_id, quantity: 3 } ])
      receipt = order.receipts.first

      expect(graphql(staff, mutation, id: receipt.id)["errors"].first["message"]).to eq("この操作の権限がありません。")
      expect(graphql(manager, mutation, id: receipt.id).dig("data", "reverseReceipt", "isReversed")).to be(true)
      expect(order.reload.status).to eq(PurchaseOrder::ORDERED)
      expect(order.lines.first.received_quantity).to eq(0)
    end
  end

  it "検収できる入荷には、逆記録したものと検収済みのものを出さない" do
    graphql(staff, record, id: order.id, receipts: [ { lineId: line_id, quantity: 1 } ])
    graphql(staff, record, id: order.id, receipts: [ { lineId: line_id, quantity: 1 } ])
    first, second = order.receipts.order(:id).to_a
    Purchasing::ReceiptService.new(manager).reverse(first, reason: "誤記録")

    body = graphql(staff, "{ inspectableReceipts { id quantity supplierName requestTitle } inspectableReceiptCount }", {})
    expect(body.dig("data", "inspectableReceiptCount")).to eq(1)
    expect(body.dig("data", "inspectableReceipts")).to eq([ { "id" => second.id.to_s, "quantity" => 1,
                                                              "supplierName" => order.supplier.name, "requestTitle" => request_a.title } ])
  end

  it "検収すると資産の候補を WorkOps に送り、二度は検収できない" do
    graphql(staff, record, id: order.id, receipts: [ { lineId: line_id, quantity: 2 } ])
    receipt = order.receipts.first
    intake = stub_request(:post, "#{AuthHelper::WORKOPS_API}/api/companies/1/asset-intakes")
             .with(body: { itemName: "ノートPC", quantity: 2, requestId: request_a.request_id,
                           purchaseOrderId: order.id, receiptId: receipt.id }.to_json)
             .to_return(status: 201, body: { id: 77 }.to_json)
    mutation = "mutation($ids: [ID!]!) { inspectReceipts(receiptIds: $ids) { id inspectedAt } }"

    expect(graphql(staff, mutation, ids: [ receipt.id ]).dig("data", "inspectReceipts").first["inspectedAt"]).to be_present
    expect(intake).to have_been_requested.once
    expect(receipt.reload.workops_asset_intake_id).to eq(77)
    expect(graphql(staff, mutation, ids: [ receipt.id ])["errors"].first["message"]).to eq("すでに検収した入荷です。")
  end
end
