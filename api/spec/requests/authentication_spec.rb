require "rails_helper"

RSpec.describe "認証" do
  let(:query) { "{ viewer { name isManager permissionSetCodes } }" }

  it "トークンがなければ 401" do
    post "/graphql", params: { query: query }
    expect(response).to have_http_status(:unauthorized)
  end

  it "購買 Web 以外の App Client のトークンは 401" do
    user = create(:user)
    post "/graphql", params: { query: query },
                     headers: { "Authorization" => "Bearer #{access_token_for(user, "other")}" }
    expect(response).to have_http_status(:unauthorized)
  end

  it "写しがなければ workops-api から取り、購買の権限があれば通す" do
    sub = "00000000-0000-0000-0000-000000000099"
    stub_request(:get, "#{AuthHelper::WORKOPS_API}/api/users/by-sub/#{sub}")
      .with(headers: { "Authorization" => "Bearer service-token" })
      .to_return(body: { cognitoSub: sub, companyId: 2, name: "青葉 管理者", email: "m@example.test",
                         permissionSetCodes: [ "TENANT_MANAGER", "PURCHASE_MANAGER" ] }.to_json,
                 headers: { "Content-Type" => "application/json" })
    body = graphql(User.new(cognito_sub: sub), query, {})

    expect(body.dig("data", "viewer")).to eq("name" => "青葉 管理者", "isManager" => true,
                                             "permissionSetCodes" => [ "TENANT_MANAGER", "PURCHASE_MANAGER" ])
    expect(User.find_by(cognito_sub: sub).company_id).to eq(2)
  end

  it "ログインより古い写しは取り直し、購買の権限がなくなっていれば 401" do
    user = create(:user, copied_at: 2.hours.ago)
    stub_request(:get, "#{AuthHelper::WORKOPS_API}/api/users/by-sub/#{user.cognito_sub}")
      .to_return(body: { cognitoSub: user.cognito_sub, companyId: 1, name: user.name, email: user.email,
                         permissionSetCodes: [ "REQUEST_EDITOR" ] }.to_json)
    post "/graphql", params: { query: query }, headers: auth_headers(user)

    expect(response).to have_http_status(:unauthorized)
  end
end
