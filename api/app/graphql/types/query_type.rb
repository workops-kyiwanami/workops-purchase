module Types
  class QueryType < BaseObject
    field :viewer, ViewerType, null: false
    field :arrangement_requests, [ ArrangementRequestType ], null: false, description: "手配待ち一覧（P-01）"
    field :purchase_orders, [ PurchaseOrderType ], null: false do
      argument :status, PurchaseOrderStatusType, required: false
      argument :supplier_id, ID, required: false
    end
    field :purchase_order, PurchaseOrderType do
      argument :id, ID
    end
    field :suppliers, [ SupplierType ], null: false do
      argument :active_only, Boolean, required: false, default_value: false
    end

    def viewer = current_user

    def arrangement_requests
      ArrangementRequest.of_company(current_user.company_id).awaiting.order(:approved_at, :id)
    end

    def purchase_orders(status: nil, supplier_id: nil)
      orders = PurchaseOrder.of_company(current_user.company_id).includes(:supplier, lines: :receipts).order(id: :desc)
      orders = orders.where(status: status) if status
      orders = orders.where(supplier_id: supplier_id) if supplier_id
      orders
    end

    def purchase_order(id:) = PurchaseOrder.of_company(current_user.company_id).find_by(id: id)

    def suppliers(active_only:)
      suppliers = Supplier.of_company(current_user.company_id).order(:name)
      active_only ? suppliers.active : suppliers
    end
  end
end
