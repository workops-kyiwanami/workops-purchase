module Purchasing
  # 権限のない操作。
  class Forbidden < Error
    def initialize = super("この操作の権限がありません。")
  end
end
