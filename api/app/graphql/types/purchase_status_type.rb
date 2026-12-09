module Types
  class PurchaseStatusType < GraphQL::Schema::Enum
    value "AWAITING_ARRANGEMENT", "手配待ち", value: ArrangementRequest::AWAITING_ARRANGEMENT
    value "ORDERED", "手配中", value: ArrangementRequest::ORDERED
    value "DELIVERED", "納品済", value: ArrangementRequest::DELIVERED
    value "CANCELLED", "手配中止", value: ArrangementRequest::CANCELLED
  end
end
