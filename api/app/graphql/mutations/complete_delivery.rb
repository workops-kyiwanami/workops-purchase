module Mutations
  class CompleteDelivery < BaseMutation
    argument :id, ID
    argument :reason, String
    type Types::PurchaseOrderType

    def resolve(id:, reason:)
      Purchasing::OrderService.new(current_user).complete_delivery(find_order(id), reason: reason)
    end
  end
end
