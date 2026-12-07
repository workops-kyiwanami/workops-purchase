# 取消と納入完了の記録。
class PurchaseOrderEvent < ApplicationRecord
  CANCEL = "cancel".freeze
  COMPLETE_DELIVERY = "complete_delivery".freeze

  belongs_to :purchase_order
  belongs_to :operator, class_name: "User"

  validates :reason, presence: true
end
