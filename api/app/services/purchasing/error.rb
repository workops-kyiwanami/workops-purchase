module Purchasing
  # 業務の規則に反した操作。メッセージは利用者にそのまま見せる。
  class Error < StandardError; end
end
