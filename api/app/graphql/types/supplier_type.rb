module Types
  class SupplierType < BaseObject
    field :id, ID, null: false
    field :name, String, null: false
    field :registration_number, String
    field :is_active, Boolean, null: false
  end
end
