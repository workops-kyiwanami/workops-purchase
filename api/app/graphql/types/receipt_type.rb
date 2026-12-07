module Types
  class ReceiptType < BaseObject
    field :id, ID, null: false
    field :line_id, ID, null: false, method: :purchase_order_line_id
    field :item_name, String, null: false
    field :quantity, Integer, null: false
    field :received_on, GraphQL::Types::ISO8601Date, null: false
    field :reason, String
    field :operator_name, String, null: false
    field :is_reversal, Boolean, null: false, method: :reversal?
    field :is_reversed, Boolean, null: false, method: :reversed?
    field :inspected_at, GraphQL::Types::ISO8601DateTime
    field :created_at, GraphQL::Types::ISO8601DateTime, null: false

    def item_name = object.purchase_order_line.item_name
    def operator_name = object.operator.name
  end
end
