module Mutations
  class CreatePurchaseOrder < BaseMutation
    argument :supplier_id, ID
    argument :quote_amount, Integer, required: false, default_value: nil
    argument :lines, [ Types::PurchaseOrderLineInputType ]
    type Types::PurchaseOrderType

    def resolve(supplier_id:, lines:, quote_amount:)
      Purchasing::OrderService.new(current_user).create(supplier_id: supplier_id, quote_amount: quote_amount,
                                                        lines: line_attributes(lines))
    end
  end
end
