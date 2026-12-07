# テスト用の User Pool。トークンを手元の鍵で署名し、JWKS と workops-api を WebMock で返す。
module AuthHelper
  REGION = "ap-northeast-1".freeze
  POOL_ID = "ap-northeast-1_TEST".freeze
  ISSUER = "https://cognito-idp.#{REGION}.amazonaws.com/#{POOL_ID}".freeze
  WEB_CLIENT_ID = "purchase-web-client".freeze
  WORKOPS_API = "https://workops.example.test".freeze
  COGNITO_DOMAIN = "https://auth.example.test".freeze
  KEY = OpenSSL::PKey::RSA.generate(2048)
  JWK = JWT::JWK.new(KEY, kid: "test-key")

  ENV["AWS_REGION"] = REGION
  ENV["COGNITO_USER_POOL_ID"] = POOL_ID
  ENV["COGNITO_WEB_CLIENT_ID"] = WEB_CLIENT_ID
  ENV["WORKOPS_API_BASE_URL"] = WORKOPS_API
  ENV["COGNITO_DOMAIN_BASE_URL"] = COGNITO_DOMAIN
  ENV["WORKOPS_API_CLIENT_ID"] = "purchase-service-client"
  ENV["WORKOPS_API_CLIENT_SECRET"] = "test-secret"

  def self.included(base)
    base.before do
      Rails.cache.clear
      stub_request(:get, "#{ISSUER}/.well-known/jwks.json").to_return(body: { keys: [ JWK.export ] }.to_json)
      stub_request(:post, "#{COGNITO_DOMAIN}/oauth2/token")
        .to_return(body: { access_token: "service-token", expires_in: 3600 }.to_json)
    end
  end

  def access_token_for(user, client_id: WEB_CLIENT_ID, auth_time: 1.hour.ago)
    claims = { sub: user.cognito_sub, iss: ISSUER, token_use: "access", client_id: client_id,
               auth_time: auth_time.to_i, iat: auth_time.to_i, exp: 1.hour.from_now.to_i }
    JWT.encode(claims, JWK.signing_key, "RS256", kid: JWK.kid)
  end

  def auth_headers(user)
    { "Authorization" => "Bearer #{access_token_for(user)}" }
  end

  def graphql(user, query, variables = {})
    post "/graphql", params: { query: query, variables: variables }.to_json,
                     headers: auth_headers(user).merge("Content-Type" => "application/json")
    response.parsed_body
  end
end
