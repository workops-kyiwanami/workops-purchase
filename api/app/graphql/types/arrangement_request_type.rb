module Types
  class ArrangementRequestType < BaseObject
    field :id, ID, null: false
    field :request_id, ID, null: false, description: "WorkOps の申請ID"
    field :title, String, null: false
    field :content, String
    field :requester_name, String, null: false
    field :request_type_name, String, null: false
    field :approved_at, GraphQL::Types::ISO8601DateTime
    field :related_asset_code, String
    field :related_asset_name, String
    field :purchase_status, PurchaseStatusType, null: false
  end
end
