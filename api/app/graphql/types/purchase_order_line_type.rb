module Types
  class PurchaseOrderLineType < BaseObject
    field :id, ID, null: false
    field :arrangement_request, ArrangementRequestType, null: false
    field :item_name, String, null: false
    field :quantity, Integer, null: false
    field :unit_price, Integer, null: false
    field :tax_category, TaxCategoryType, null: false
    field :amount, Integer, null: false
    field :received_quantity, Integer, null: false
    field :closed_quantity, Integer, null: false
    field :remaining_quantity, Integer, null: false
  end
end
