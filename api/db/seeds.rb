# 手元の開発で、WorkOps を起動しなくても購買の画面に手配待ち・発注・入荷が出るようにする初期データ。
# development のときだけ入れる。何度流しても重複しない。
# 申請の番号と件名は、WorkOps の local の初期データ（workops-db の V8）の北浜精密機器の申請に合わせる。
return unless Rails.env.development?

company_id = 1
# 操作した人は、手元の既定の利用者（kthm-manager。WorkOps の local と同じ）にする。
manager_sub = "00000000-0000-0000-0000-000000000003"
manager_copy = Workops::LocalApiClient.new.find_user(manager_sub)
manager = User.find_or_create_by!(cognito_sub: manager_sub) do |user|
  user.company_id = manager_copy.fetch("companyId")
  user.name = manager_copy.fetch("name")
  user.email = manager_copy.fetch("email")
  user.permission_set_codes = manager_copy.fetch("permissionSetCodes")
  user.copied_at = Time.current
end

office_supplier = Supplier.find_or_create_by!(company_id: company_id, name: "北浜OA販売株式会社") do |supplier|
  supplier.registration_number = "T1234567890123"
end
Supplier.find_or_create_by!(company_id: company_id, name: "東和オフィス機器")

# 手配待ちのまま残す申請（WorkOps の申請 3）
ArrangementRequest.find_or_create_by!(company_id: company_id, request_id: 3) do |request|
  request.title = "情報システム部タブレット購入申請"
  request.requester_name = "北浜 編集者"
  request.request_type_name = "備品購入申請"
  request.approved_at = Time.zone.parse("2026-05-03 10:00")
end

# 発注済みで、2台のうち1台だけ入荷した申請（WorkOps の申請 5）。発注と入荷は画面と同じサービスで作る。
ordered_request = ArrangementRequest.find_or_create_by!(company_id: company_id, request_id: 5) do |request|
  request.title = "総務部デスクトップPC購入申請"
  request.requester_name = "北浜 編集者"
  request.request_type_name = "備品購入申請"
  request.approved_at = Time.zone.parse("2026-05-04 11:00")
end
unless PurchaseOrderLine.exists?(arrangement_request: ordered_request)
  orders = Purchasing::OrderService.new(manager)
  order = orders.create(supplier_id: office_supplier.id, quote_amount: 264_000,
                        lines: [ { arrangement_request_id: ordered_request.id, item_name: "デスクトップPC",
                                   quantity: 2, unit_price: 120_000, tax_category: "standard" } ])
  orders.place(order)
  Purchasing::ReceiptService.new(manager).record(order.reload, { order.lines.first.id => 1 },
                                                 received_on: Date.current)
end
