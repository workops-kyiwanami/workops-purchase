require "rails_helper"

RSpec.describe "仕入先" do
  let(:mutation) { 'mutation { createSupplier(name: "青葉商事", registrationNumber: "T1234567890123") { name isActive } }' }

  it "購買担当は登録できない" do
    body = graphql(create(:user), mutation, {})
    expect(body["errors"].first["message"]).to eq("この操作の権限がありません。")
  end

  it "購買管理者は登録でき、登録番号の形を確かめる" do
    manager = create(:user, :manager)
    expect(graphql(manager, mutation, {}).dig("data", "createSupplier")).to eq("name" => "青葉商事", "isActive" => true)

    body = graphql(manager, 'mutation { createSupplier(name: "誤り", registrationNumber: "123") { name } }', {})
    expect(body["errors"].first["message"]).to include("T と13桁の数字")
  end
end
