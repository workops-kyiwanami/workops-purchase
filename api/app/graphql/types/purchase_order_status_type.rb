module Types
  class PurchaseOrderStatusType < GraphQL::Schema::Enum
    value "DRAFT", "作成中", value: PurchaseOrder::DRAFT
    value "ORDERED", "発注済", value: PurchaseOrder::ORDERED
    value "COMPLETED", "完了", value: PurchaseOrder::COMPLETED
    value "CANCELLED", "取消", value: PurchaseOrder::CANCELLED
  end
end
