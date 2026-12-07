module Purchasing
  # 他社の行や、ない行。
  class NotFound < Error
    def initialize(message = "見つかりません。") = super
  end
end
