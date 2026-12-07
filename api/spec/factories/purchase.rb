FactoryBot.define do
  factory :user do
    company_id { 1 }
    sequence(:cognito_sub) { |n| format("00000000-0000-0000-0000-%012d", n) }
    name { "北浜 購買担当" }
    email { "staff@example.test" }
    permission_set_codes { [ User::STAFF ] }
    synced_at { Time.current }

    trait :manager do
      name { "北浜 購買管理者" }
      permission_set_codes { [ User::MANAGER ] }
    end
  end

  factory :supplier do
    company_id { 1 }
    sequence(:name) { |n| "仕入先#{n}" }
    registration_number { "T1234567890123" }
  end

  factory :arrangement_request do
    company_id { 1 }
    sequence(:request_id) { |n| 1000 + n }
    title { "ノートPC購入申請" }
    requester_name { "北浜 編集者" }
    request_type_name { "備品購入申請" }
    approved_at { 1.day.ago }
  end

  factory :purchase_order do
    company_id { 1 }
    supplier
    transient do
      arrangement_request { nil }
      quantity { 3 }
    end

    after(:build) do |order, evaluator|
      request = evaluator.arrangement_request || build(:arrangement_request, company_id: order.company_id)
      order.lines.build(company_id: order.company_id, arrangement_request: request, item_name: "ノートPC",
                        quantity: evaluator.quantity, unit_price: 150_000, tax_category: "standard")
    end

    trait :ordered do
      status { PurchaseOrder::ORDERED }
      ordered_at { Time.current }
    end
  end
end
