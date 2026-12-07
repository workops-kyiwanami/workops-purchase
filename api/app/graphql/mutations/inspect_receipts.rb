module Mutations
  class InspectReceipts < BaseMutation
    argument :receipt_ids, [ ID ]
    type [ Types::ReceiptType ]

    def resolve(receipt_ids:)
      Purchasing::InspectionService.new(current_user, Workops::ApiClient.from_env).inspect_receipts(receipt_ids.map(&:to_i))
    end
  end
end
