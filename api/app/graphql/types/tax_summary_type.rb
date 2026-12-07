module Types
  class TaxSummaryType < BaseObject
    field :tax_category, TaxCategoryType, null: false
    field :rate_percent, Integer, null: false
    field :subtotal, Integer, null: false
    field :tax, Integer, null: false

    def tax_category = object[:tax_category]
    def rate_percent = object[:rate_percent]
    def subtotal = object[:subtotal]
    def tax = object[:tax]
  end
end
