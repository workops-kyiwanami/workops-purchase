module Types
  class PurchaseOrderLineInputType < BaseInputObject
    argument :arrangement_request_id, ID
    argument :item_name, String
    argument :quantity, Integer
    argument :unit_price, Integer
    argument :tax_category, TaxCategoryType
  end
end
