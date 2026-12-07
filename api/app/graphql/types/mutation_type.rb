module Types
  class MutationType < BaseObject
    field :create_purchase_order, mutation: Mutations::CreatePurchaseOrder
    field :update_purchase_order, mutation: Mutations::UpdatePurchaseOrder
    field :place_purchase_order, mutation: Mutations::PlacePurchaseOrder
    field :cancel_purchase_order, mutation: Mutations::CancelPurchaseOrder
    field :complete_delivery, mutation: Mutations::CompleteDelivery
    field :record_receipts, mutation: Mutations::RecordReceipts
    field :receive_all_remaining, mutation: Mutations::ReceiveAllRemaining
    field :reverse_receipt, mutation: Mutations::ReverseReceipt
    field :inspect_receipts, mutation: Mutations::InspectReceipts
    field :create_supplier, mutation: Mutations::CreateSupplier
    field :update_supplier, mutation: Mutations::UpdateSupplier
  end
end
