module Types
  class ViewerType < BaseObject
    field :name, String, null: false
    field :is_manager, Boolean, null: false, method: :purchase_manager?
    # 共通ヘッダーで、WorkOps の申請・資産・管理を出し分けるために使う。
    field :permission_set_codes, [ String ], null: false
  end
end
