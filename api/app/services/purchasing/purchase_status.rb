module Purchasing
  # 申請の購買状況を、申請に紐づく明細から決める。分割発注のときは最も遅れている明細に合わせる。
  class PurchaseStatus
    def self.of(arrangement_request)
      lines = arrangement_request.purchase_order_lines.includes(:purchase_order, :receipts).to_a
      live = lines.reject { |line| line.purchase_order.status == PurchaseOrder::CANCELLED && line.received_quantity.zero? }
      live = live.reject(&:closed_without_receipt?)
      return lines.any? ? ArrangementRequest::CANCELLED : ArrangementRequest::AWAITING_ARRANGEMENT if live.empty?
      return ArrangementRequest::AWAITING_ARRANGEMENT if live.any? { |line| line.purchase_order.draft? }
      return ArrangementRequest::ORDERED if live.any? { |line| line.remaining_quantity.positive? }

      ArrangementRequest::DELIVERED
    end
  end
end
