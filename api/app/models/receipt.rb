# 入荷。逆記録は数量を負にした行で、元の入荷を reversal_of で指す。
class Receipt < ApplicationRecord
  belongs_to :purchase_order_line
  belongs_to :operator, class_name: "User"
  belongs_to :reversal_of, class_name: "Receipt", optional: true
  has_one :reversal, class_name: "Receipt", foreign_key: :reversal_of_id, inverse_of: :reversal_of

  validates :quantity, numericality: { only_integer: true, other_than: 0 }

  def reversal? = reversal_of_id.present?
  def reversed? = reversal.present?
  def inspected? = inspected_at.present?
end
