module Mutations
  class ReverseReceipt < BaseMutation
    argument :receipt_id, ID
    argument :reason, String
    type Types::ReceiptType

    def resolve(receipt_id:, reason:)
      receipt = Receipt.of_company(current_user.company_id).find_by(id: receipt_id) or
        raise Purchasing::NotFound, "入荷が見つかりません。"
      Purchasing::ReceiptService.new(current_user).reverse(receipt, reason: reason)
    end
  end
end
