module Types
  class PurchaseOrderType < BaseObject
    field :id, ID, null: false
    field :status, PurchaseOrderStatusType, null: false
    field :supplier, SupplierType, null: false
    field :version, Integer, null: false
    field :quote_amount, Integer
    field :has_quote_file, Boolean, null: false
    field :lines, [ PurchaseOrderLineType ], null: false
    field :versions, [ PurchaseOrderVersionType ], null: false
    field :events, [ PurchaseOrderEventType ], null: false
    field :receipts, [ ReceiptType ], null: false
    field :tax_summary, [ TaxSummaryType ], null: false
    field :subtotal, Integer, null: false
    field :total_tax, Integer, null: false
    field :total, Integer, null: false
    field :ordered_at, GraphQL::Types::ISO8601DateTime
    field :created_at, GraphQL::Types::ISO8601DateTime, null: false

    def has_quote_file = object.quote_file.attached?
    def receipts = object.receipts.includes(:operator, :reversal, :purchase_order_line).order(:id)
  end
end
