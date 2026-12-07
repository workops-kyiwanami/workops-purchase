module Mutations
  class RecordReceipts < BaseMutation
    argument :purchase_order_id, ID
    argument :receipts, [ Types::ReceiptInputType ]
    argument :received_on, GraphQL::Types::ISO8601Date
    type Types::PurchaseOrderType

    def resolve(purchase_order_id:, receipts:, received_on:)
      quantities = receipts.to_h { |receipt| [ receipt.line_id.to_i, receipt.quantity ] }
      Purchasing::ReceiptService.new(current_user).record(find_order(purchase_order_id), quantities,
                                                          received_on: received_on)
    end
  end
end
