module Purchasing
  # 権限のない操作。
  class Forbidden < Error
    def initialize(message = "この操作の権限がありません。") = super
  end
end
