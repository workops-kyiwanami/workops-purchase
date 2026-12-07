module Types
  class TaxSummaryType < BaseObject
    field :tax_category, TaxCategoryType, null: false
    field :subtotal, Integer, null: false
    field :tax, Integer, null: false

    def tax_category = object[:tax_category]
    def subtotal = object[:subtotal]
    def tax = object[:tax]
  end
end
