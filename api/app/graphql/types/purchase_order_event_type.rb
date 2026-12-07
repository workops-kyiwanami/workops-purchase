module Types
  class PurchaseOrderEventType < BaseObject
    field :kind, String, null: false, description: "cancel（取消）または complete_delivery（納入完了）"
    field :reason, String, null: false
    field :operator_name, String, null: false
    field :created_at, GraphQL::Types::ISO8601DateTime, null: false

    def operator_name = object.operator.name
  end
end
