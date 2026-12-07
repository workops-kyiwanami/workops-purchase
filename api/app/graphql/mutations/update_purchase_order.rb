module Mutations
  class UpdatePurchaseOrder < BaseMutation
    argument :id, ID
    argument :supplier_id, ID
    argument :quote_amount, Integer, required: false
    argument :lines, [ Types::PurchaseOrderLineInputType ]
    argument :reason, String
    type Types::PurchaseOrderType

    def resolve(id:, supplier_id:, lines:, reason:, quote_amount: nil)
      Purchasing::OrderService.new(current_user).update(find_order(id), supplier_id: supplier_id,
                                                                        quote_amount: quote_amount,
                                                                        lines: line_params(lines), reason: reason)
    end
  end
end
