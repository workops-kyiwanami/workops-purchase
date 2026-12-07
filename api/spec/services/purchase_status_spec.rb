require "rails_helper"

RSpec.describe Purchasing::PurchaseStatus do
  let(:request_a) { create(:arrangement_request) }
  let(:staff) { create(:user) }

  def receive(line, quantity)
    line.receipts.create!(company_id: 1, quantity: quantity, received_on: Date.current, operator: staff, created_at: Time.current)
  end

  it "明細がなければ手配待ち、作成中の発注だけなら手配待ち" do
    expect(described_class.of(request_a)).to eq("AWAITING_ARRANGEMENT")
    create(:purchase_order, arrangement_request: request_a)
    expect(described_class.of(request_a.reload)).to eq("AWAITING_ARRANGEMENT")
  end

  it "分割発注では最も遅れている明細に合わせる" do
    full = create(:purchase_order, :ordered, arrangement_request: request_a, quantity: 1)
    part = create(:purchase_order, :ordered, arrangement_request: request_a, quantity: 2)
    receive(full.lines.first, 1)
    receive(part.lines.first, 1)
    expect(described_class.of(request_a.reload)).to eq("ORDERED")

    receive(part.lines.first, 1)
    expect(described_class.of(request_a.reload)).to eq("DELIVERED")
  end

  it "発注を入荷前に取り消すと手配中止" do
    order = create(:purchase_order, :ordered, arrangement_request: request_a)
    Purchasing::OrderService.new(create(:user, :manager)).cancel(order, reason: "不要")
    expect(described_class.of(request_a.reload)).to eq("CANCELLED")
  end
end
