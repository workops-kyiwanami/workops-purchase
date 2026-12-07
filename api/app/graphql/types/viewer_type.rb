module Types
  class ViewerType < BaseObject
    field :name, String, null: false
    field :email, String, null: false
    field :is_manager, Boolean, null: false, method: :purchase_manager?
  end
end
