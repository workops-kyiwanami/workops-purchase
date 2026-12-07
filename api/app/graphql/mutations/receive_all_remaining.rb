module Mutations
  class ReceiveAllRemaining < BaseMutation
    argument :purchase_order_id, ID
    argument :received_on, GraphQL::Types::ISO8601Date
    type Types::PurchaseOrderType

    def resolve(purchase_order_id:, received_on:)
      Purchasing::ReceiptService.new(current_user).receive_all(find_order(purchase_order_id), received_on: received_on)
    end
  end
end
