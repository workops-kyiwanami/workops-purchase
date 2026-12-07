module Types
  class PurchaseOrderVersionType < BaseObject
    field :version, Integer, null: false
    field :reason, String, null: false
    field :operator_name, String, null: false
    field :created_at, GraphQL::Types::ISO8601DateTime, null: false

    def operator_name = object.operator.name
  end
end
