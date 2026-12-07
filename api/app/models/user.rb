# WorkOps を正とする利用者の写し。
class User < ApplicationRecord
  STAFF = "PURCHASE_STAFF".freeze
  MANAGER = "PURCHASE_MANAGER".freeze

  def purchase_staff?
    permission_set_codes.intersect?([ STAFF, MANAGER ])
  end

  def purchase_manager?
    permission_set_codes.include?(MANAGER)
  end
end
