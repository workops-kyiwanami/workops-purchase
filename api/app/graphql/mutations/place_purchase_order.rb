module Mutations
  class PlacePurchaseOrder < BaseMutation
    argument :id, ID
    type Types::PurchaseOrderType

    def resolve(id:) = Purchasing::OrderService.new(current_user).place(find_order(id))
  end
end
