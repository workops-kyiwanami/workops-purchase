# 発注の版。操作者・日時・理由と、その時点の明細の写しを持つ。
class PurchaseOrderVersion < ApplicationRecord
  belongs_to :purchase_order
  belongs_to :operator, class_name: "User"

  validates :reason, presence: true
end
