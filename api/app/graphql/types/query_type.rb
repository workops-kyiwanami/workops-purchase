module Types
  class QueryType < BaseObject
    field :viewer, ViewerType, null: false
    field :arrangement_requests, [ ArrangementRequestType ], null: false, description: "手配待ち一覧（P-01）"
    field :purchase_orders, [ PurchaseOrderType ], null: false do
      argument :status, PurchaseOrderStatusType, required: false, default_value: nil
      argument :supplier_id, ID, required: false, default_value: nil
    end
    field :purchase_order, PurchaseOrderType do
      argument :id, ID
    end
    field :inspectable_receipts, [ ReceiptType ], null: false, description: "検収できる入荷（P-06）"
    field :suppliers, [ SupplierType ], null: false do
      argument :active_only, Boolean, required: false, default_value: false
    end

    def viewer = current_user

    def arrangement_requests
      ArrangementRequest.of_company(current_user.company_id).awaiting.order(:approved_at, :id)
    end

    def purchase_orders(status:, supplier_id:)
      orders = PurchaseOrder.of_company(current_user.company_id).includes(:supplier, lines: :receipts).order(id: :desc)
      orders = orders.where(status: status) if status
      orders = orders.where(supplier_id: supplier_id) if supplier_id
      orders
    end

    def purchase_order(id:) = PurchaseOrder.of_company(current_user.company_id).find_by(id: id)

    # 逆記録でも逆記録済みでもなく、まだ検収していない入荷。
    def inspectable_receipts
      Receipt.of_company(current_user.company_id)
             .where(reversal_of_id: nil, inspected_at: nil)
             .where.not(id: Receipt.where.not(reversal_of_id: nil).select(:reversal_of_id))
             .includes(:operator, :reversal, purchase_order_line: [ :arrangement_request, { purchase_order: :supplier } ])
             .order(:id)
    end

    def suppliers(active_only:)
      suppliers = Supplier.of_company(current_user.company_id).order(:name)
      active_only ? suppliers.active : suppliers
    end
  end
end
