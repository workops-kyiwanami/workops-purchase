# WorkOps で承認された、購買手配ありの申請。purchase_status は WorkOps に知らせた購買状況。
class ArrangementRequest < ApplicationRecord
  AWAITING_ARRANGEMENT = "AWAITING_ARRANGEMENT".freeze
  ORDERED = "ORDERED".freeze
  DELIVERED = "DELIVERED".freeze
  CANCELLED = "CANCELLED".freeze

  has_many :purchase_order_lines, dependent: :restrict_with_error

  # 手配待ち一覧（P-01）。取消されていない発注の明細にまだ載っていない申請。
  scope :awaiting, lambda {
    where(purchase_status: AWAITING_ARRANGEMENT)
      .where.not(id: PurchaseOrderLine.joins(:purchase_order)
                                      .where.not(purchase_orders: { status: PurchaseOrder::CANCELLED })
                                      .select(:arrangement_request_id))
  }
end
