module Purchasing
  # 検収。入荷をまとめて検収し、資産の候補として WorkOps の受け入れ待ちに送る。
  class InspectionService
    def initialize(user, api_client: Workops::ApiClient.default)
      @user = user
      @api_client = api_client
    end

    def inspect_receipts(receipt_ids)
      receipts = Receipt.of_company(@user.company_id).where(id: receipt_ids)
                        .includes(:reversal, purchase_order_line: :arrangement_request).to_a
      raise NotFound, "入荷が見つかりません。" if receipts.size != receipt_ids.uniq.size

      receipts.each do |receipt|
        raise Error, "逆記録した入荷は検収できません。" if receipt.reversal? || receipt.reversed?
        raise Error, "すでに検収した入荷です。" if receipt.inspected?
      end
      # WorkOps は入荷IDで重複を捨てるため、途中で失敗しても送り直せる。
      receipts.each do |receipt|
        line = receipt.purchase_order_line
        intake = @api_client.register_asset_intake(
          receipt.company_id, item_name: line.item_name, quantity: receipt.quantity,
                              request_id: line.arrangement_request.request_id,
                              purchase_order_id: line.purchase_order_id, receipt_id: receipt.id
        )
        receipt.update!(inspected_at: Time.current, workops_asset_intake_id: intake.fetch("id"))
      end
      receipts
    end
  end
end
