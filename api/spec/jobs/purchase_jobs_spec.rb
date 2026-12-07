require "rails_helper"

RSpec.describe "ジョブ" do
  describe ReceiveApprovalsJob do
    let(:message) { { body: { companyId: 1, requestId: 501 }.to_json, receipt_handle: "h1" } }

    before do
      ENV["APPROVAL_QUEUE_URL"] = "https://sqs.test/q"
      Aws.config[:sqs] = { stub_responses: { receive_message: [ { messages: [ message, message ] }, { messages: [] } ] } }
      stub_request(:get, "#{AuthHelper::WORKOPS_API}/api/companies/1/requests/501")
        .to_return(body: { id: 501, title: "ノートPC購入申請", requesterName: "北浜 編集者", requestTypeName: "備品購入申請",
                           approvedAt: "2026-12-01T10:00:00", relatedAsset: { id: 5, code: "PC-001", name: "旧PC" } }.to_json)
    end

    it "承認を手配待ちにし、同じ承認が二度届いても1件にする" do
      deleted = []
      allow_any_instance_of(Aws::SQS::Client).to receive(:delete_message) { |_client, params| deleted << params[:receipt_handle] }
      described_class.perform_now

      expect(ArrangementRequest.where(company_id: 1, request_id: 501).sole)
        .to have_attributes(title: "ノートPC購入申請", related_asset_code: "PC-001", purchase_status: "AWAITING_ARRANGEMENT")
      expect(deleted).to eq(%w[h1 h1])
    end
  end

  describe NotifyPurchaseStatusJob do
    it "購買状況が変わったときだけ WorkOps に知らせる" do
      request_a = create(:arrangement_request)
      create(:purchase_order, :ordered, arrangement_request: request_a)
      put_status = stub_request(:put, "#{AuthHelper::WORKOPS_API}/api/companies/1/requests/#{request_a.request_id}/purchase-status")
                   .with(body: { purchaseStatusCode: "ORDERED" }.to_json).to_return(status: 204)

      described_class.perform_now(request_a.id)
      described_class.perform_now(request_a.id)

      expect(put_status).to have_been_requested.once
      expect(request_a.reload.purchase_status).to eq("ORDERED")
    end
  end
end
