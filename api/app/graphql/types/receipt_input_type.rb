module Types
  class ReceiptInputType < BaseInputObject
    argument :line_id, ID
    argument :quantity, Integer
  end
end
