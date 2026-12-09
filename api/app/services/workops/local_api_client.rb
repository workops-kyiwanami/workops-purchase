module Workops
  # 手元の開発で、workops-api を起動せずに購買だけを動かすためのスタブ。Workops::ApiClient と同じメソッドを持つ。
  # 利用者は WorkOps の local の初期データ（workops-db の db/seed/local の V6・V12）と同じ人を返す。
  # 購買状況の通知と資産登録待ちの登録は、WorkOps へ送らずにログだけ残す。
  class LocalApiClient
    USERS = {
      "00000000-0000-0000-0000-000000000001" => { companyId: 1, name: "北浜 閲覧者", email: "kthm-viewer@example.local",
                                                   permissionSetCodes: %w[REQUEST_VIEWER ASSET_VIEWER] },
      "00000000-0000-0000-0000-000000000002" => { companyId: 1, name: "北浜 編集者", email: "kthm-editor@example.local",
                                                   permissionSetCodes: %w[REQUEST_EDITOR ASSET_EDITOR PURCHASE_STAFF] },
      "00000000-0000-0000-0000-000000000003" => { companyId: 1, name: "北浜 管理者", email: "kthm-manager@example.local",
                                                   permissionSetCodes: %w[TENANT_MANAGER REQUEST_MANAGER ASSET_MANAGER
                                                                          PURCHASE_MANAGER] },
      "00000000-0000-0000-0000-000000000004" => { companyId: 2, name: "青葉 閲覧者", email: "aoba-viewer@example.local",
                                                   permissionSetCodes: %w[REQUEST_VIEWER ASSET_VIEWER] },
      "00000000-0000-0000-0000-000000000005" => { companyId: 2, name: "青葉 編集者", email: "aoba-editor@example.local",
                                                   permissionSetCodes: %w[REQUEST_EDITOR ASSET_EDITOR PURCHASE_STAFF] },
      "00000000-0000-0000-0000-000000000006" => { companyId: 2, name: "青葉 管理者", email: "aoba-manager@example.local",
                                                   permissionSetCodes: %w[TENANT_MANAGER REQUEST_MANAGER ASSET_MANAGER
                                                                          PURCHASE_MANAGER] }
    }.freeze

    def find_user(sub)
      user = USERS[sub] or raise ApiClient::NotFound, "GET /api/users/by-sub/#{sub}"
      user.transform_keys(&:to_s)
    end

    # 承認キューから届いた申請の中身。WorkOps の申請は読めないため、申請番号から作った値を返す。
    def find_request(_company_id, request_id)
      { "title" => "申請 #{request_id}", "requesterName" => "北浜 編集者", "requestTypeName" => "備品購入申請",
        "approvedAt" => Time.current.iso8601, "relatedAsset" => nil }
    end

    def update_purchase_status(company_id, request_id, purchase_status_code)
      Rails.logger.info("local stub: purchase status company_id=#{company_id} request_id=#{request_id} " \
                        "status=#{purchase_status_code}")
      nil
    end

    def register_asset_intake(company_id, item_name:, quantity:, request_id:, purchase_order_id:, receipt_id:)
      Rails.logger.info("local stub: asset intake company_id=#{company_id} item=#{item_name} quantity=#{quantity} " \
                        "request_id=#{request_id} purchase_order_id=#{purchase_order_id} receipt_id=#{receipt_id}")
      { "id" => receipt_id }
    end
  end
end
