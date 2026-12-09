require "rails_helper"

# development の config.x.local_login があるときだけ、Cognito を使わない手元用に切り替わることを確かめる。
RSpec.describe "手元用のログイン" do
  let(:sub) { "00000000-0000-0000-0000-000000000003" }

  context "config.x.local_login があるとき" do
    around do |example|
      Rails.configuration.x.local_login = { sub: sub, auth_time: 1_700_000_000 }
      example.run
    ensure
      Rails.configuration.x.local_login = nil
    end

    it "トークンを確かめず、決まった利用者の claims を返す" do
      claims = Cognito::AccessTokenVerifier.from_env.verify("local")

      expect(claims).to eq("sub" => sub, "auth_time" => 1_700_000_000)
    end

    it "Cognito でトークンを取らずに workops-api を呼ぶ" do
      user = stub_request(:get, "#{AuthHelper::WORKOPS_API}/api/users/by-sub/#{sub}")
        .with(headers: { "Authorization" => "Bearer local" })
        .to_return(body: { companyId: 1 }.to_json)

      expect(Workops::ApiClient.from_env.find_user(sub)).to eq("companyId" => 1)
      expect(user).to have_been_requested
      expect(a_request(:post, "#{AuthHelper::COGNITO_DOMAIN}/oauth2/token")).not_to have_been_made
    end
  end

  context "config.x.local_login がないとき" do
    it "Cognito の検証役を使う" do
      expect(Cognito::AccessTokenVerifier.from_env).to be_a(Cognito::AccessTokenVerifier)
    end
  end
end
