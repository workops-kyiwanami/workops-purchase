require "net/http"

module Cognito
  # 購買 Web の利用者のアクセストークンを、User Pool の JWKS で検証する。
  class AccessTokenVerifier
    class InvalidToken < StandardError; end

    # 手元の開発環境（development）では、Cognito を使わない手元用の検証役を返す。
    # 決まった利用者の sub と auth_time は config/environments/development.rb の config.x.local_login に置く。
    def self.from_env
      return LocalLogin::AccessTokenVerifier.new(**Rails.configuration.x.local_login) if Rails.env.development?

      region = ENV.fetch("AWS_REGION")
      new(issuer: "https://cognito-idp.#{region}.amazonaws.com/#{ENV.fetch('COGNITO_USER_POOL_ID')}",
          client_id: ENV.fetch("COGNITO_WEB_CLIENT_ID"))
    end

    def initialize(issuer:, client_id:)
      @issuer = issuer
      @client_id = client_id
    end

    # @return [Hash] 検証した claims
    def verify(token)
      claims, = JWT.decode(token, nil, true, algorithms: [ "RS256" ], iss: @issuer, verify_iss: true, jwks: jwks_loader)
      raise InvalidToken, "not an access token" unless claims["token_use"] == "access"
      raise InvalidToken, "unexpected client" unless claims["client_id"] == @client_id

      claims
    rescue JWT::DecodeError => error
      raise InvalidToken, error.message
    end

    private

    # 鍵が見つからないときだけ JWKS を取り直す。
    def jwks_loader
      lambda do |options|
        Rails.cache.delete(jwks_cache_key) if options[:kid_not_found]
        keys = Rails.cache.fetch(jwks_cache_key, expires_in: 1.hour) do
          JSON.parse(Net::HTTP.get(URI("#{@issuer}/.well-known/jwks.json")))
        end
        JWT::JWK::Set.new(keys)
      end
    end

    def jwks_cache_key = "cognito-jwks:#{@issuer}"
  end
end
