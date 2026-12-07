module Mutations
  class CancelPurchaseOrder < BaseMutation
    argument :id, ID
    argument :reason, String
    type Types::PurchaseOrderType

    def resolve(id:, reason:) = Purchasing::OrderService.new(current_user).cancel(find_order(id), reason: reason)
  end
end
