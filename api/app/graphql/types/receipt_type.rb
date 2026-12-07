module Types
  class ReceiptType < BaseObject
    field :id, ID, null: false
    field :line_id, ID, null: false, method: :purchase_order_line_id
    field :purchase_order_id, ID, null: false
    field :supplier_name, String, null: false
    field :request_title, String, null: false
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
    def purchase_order_id = object.purchase_order_line.purchase_order_id
    def supplier_name = object.purchase_order_line.purchase_order.supplier.name
    def request_title = object.purchase_order_line.arrangement_request.title
    def operator_name = object.operator.name
  end
end
