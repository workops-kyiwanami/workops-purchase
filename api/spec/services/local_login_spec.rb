require "rails_helper"

# 手元の開発環境（development）のときだけ、Cognito と workops-api を使わない手元用に切り替わることを確かめる。
RSpec.describe "手元用の切り替え" do
  let(:sub) { "00000000-0000-0000-0000-000000000003" }

  context "development のとき" do
    around do |example|
      Rails.configuration.x.local_login = { sub: sub, auth_time: 1_700_000_000 }
      example.run
    ensure
      Rails.configuration.x.local_login = nil
    end

    before { allow(Rails).to receive(:env).and_return(ActiveSupport::EnvironmentInquirer.new("development")) }

    it "トークンを確かめず、決まった利用者の claims を返す" do
      claims = Cognito::AccessTokenVerifier.from_env.verify("local")

      expect(claims).to eq("sub" => sub, "auth_time" => 1_700_000_000)
    end

    it "workops-api を呼ばず、手元用のスタブで WorkOps の local と同じ利用者を返す" do
      user = Workops::ApiClient.from_env.find_user(sub)

      expect(user).to include("companyId" => 1, "name" => "北浜 管理者")
      expect(user.fetch("permissionSetCodes")).to include(User::MANAGER)
      expect(a_request(:any, /#{AuthHelper::WORKOPS_API}/)).not_to have_been_made
    end

    it "スタブは知らない利用者を見つからないとして扱う" do
      expect { Workops::ApiClient.from_env.find_user("unknown") }.to raise_error(Workops::ApiClient::NotFound)
    end

    it "スタブは購買状況の通知と受け入れ待ちの登録を、WorkOps へ送らずに受け付ける" do
      client = Workops::ApiClient.from_env

      expect(client.update_purchase_status(1, 5, "ORDERED")).to be_nil
      expect(client.register_asset_intake(1, item_name: "PC", quantity: 1, request_id: 5, purchase_order_id: 1,
                                             receipt_id: 9)).to eq("id" => 9)
      expect(a_request(:any, /#{AuthHelper::WORKOPS_API}/)).not_to have_been_made
    end
  end

  context "development でないとき" do
    it "Cognito の検証役と、本物の workops-api を呼ぶ処理を使う" do
      expect(Cognito::AccessTokenVerifier.from_env).to be_a(Cognito::AccessTokenVerifier)
      expect(Workops::ApiClient.from_env).to be_a(Workops::ApiClient)
    end
  end
end
