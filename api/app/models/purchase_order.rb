# 発注。作成中 → 発注済 → 完了、または取消。変更は版で記録する。
class PurchaseOrder < ApplicationRecord
  DRAFT = "draft".freeze
  ORDERED = "ordered".freeze
  COMPLETED = "completed".freeze
  CANCELLED = "cancelled".freeze

  belongs_to :supplier
  has_many :lines, -> { order(:id) }, class_name: "PurchaseOrderLine", dependent: :destroy, inverse_of: :purchase_order
  has_many :versions, -> { order(:version) }, class_name: "PurchaseOrderVersion", dependent: :destroy
  has_many :events, -> { order(:id) }, class_name: "PurchaseOrderEvent", dependent: :destroy
  has_many :receipts, through: :lines
  has_one_attached :quote_file

  validates :status, inclusion: { in: [ DRAFT, ORDERED, COMPLETED, CANCELLED ] }
  validates :quote_amount, numericality: { only_integer: true, greater_than_or_equal_to: 0 }, allow_nil: true
  validate :supplier_in_same_company

  def draft? = status == DRAFT
  def ordered? = status == ORDERED

  # 税率別の小計と税額。税額は税率ごとに合計してから切り捨てる。
  def tax_summary
    lines.group_by(&:tax_category).map do |category, category_lines|
      subtotal = category_lines.sum(&:amount)
      rate = PurchaseOrderLine::TAX_RATES.fetch(category)
      { tax_category: category, rate_percent: rate, subtotal: subtotal, tax: subtotal * rate / 100 }
    end
  end

  def subtotal = lines.sum(&:amount)
  def total_tax = tax_summary.sum { |row| row[:tax] }
  def total = subtotal + total_tax

  def snapshot
    {
      supplier_id: supplier_id,
      quote_amount: quote_amount,
      lines: lines.map { |line| line.slice(:arrangement_request_id, :item_name, :quantity, :unit_price, :tax_category) }
    }
  end

  private

  def supplier_in_same_company
    errors.add(:supplier, "が見つかりません") if supplier && supplier.company_id != company_id
  end
end
