# 発注の明細。申請と明細単位で互いの ID を持つ。
class PurchaseOrderLine < ApplicationRecord
  TAX_RATES = { "standard" => 10, "reduced" => 8, "exempt" => 0 }.freeze

  belongs_to :purchase_order, inverse_of: :lines
  belongs_to :arrangement_request
  has_many :receipts, dependent: :restrict_with_error

  validates :item_name, presence: true, length: { maximum: 100 }
  validates :quantity, numericality: { only_integer: true, greater_than: 0 }
  validates :unit_price, numericality: { only_integer: true, greater_than_or_equal_to: 0 }
  validates :tax_category, inclusion: { in: TAX_RATES.keys }
  validate :arrangement_request_in_same_company

  def amount = quantity * unit_price
  def received_quantity = receipts.sum(&:quantity)
  # 取消・納入完了で打ち切った分を除いた、入荷を待つ数量。
  def expected_quantity = quantity - closed_quantity
  def remaining_quantity = [ expected_quantity - received_quantity, 0 ].max
  def fully_received? = expected_quantity.positive? && received_quantity >= expected_quantity
  def closed_without_receipt? = expected_quantity.zero?

  private

  def arrangement_request_in_same_company
    return if arrangement_request.nil? || arrangement_request.company_id == company_id

    errors.add(:arrangement_request, "が見つかりません")
  end
end
