require "net/http"

module Workops
  # workops-api を、Cognito のクライアントクレデンシャルで得たトークンで呼ぶ。
  class ApiClient
    SCOPES = %w[requests.read requests.purchase-status assets.intake users.read].map { |s| "workops-api/#{s}" }.freeze

    class Error < StandardError; end
    class NotFound < Error; end

    # development の config.x.local_login があれば、Cognito でトークンを取らない。
    # 手元の workops-api は local プロファイルで、トークンを確かめない。
    def self.from_env
      if Rails.configuration.x.local_login.present?
        return new(base_url: ENV.fetch("WORKOPS_API_BASE_URL"), token_url: nil, client_id: nil, client_secret: nil,
                   token: "local")
      end

      new(
        base_url: ENV.fetch("WORKOPS_API_BASE_URL"),
        token_url: "#{ENV.fetch('COGNITO_DOMAIN_BASE_URL')}/oauth2/token",
        client_id: ENV.fetch("WORKOPS_API_CLIENT_ID"),
        client_secret: ENV.fetch("WORKOPS_API_CLIENT_SECRET"),
        token: nil
      )
    end

    # token を渡したときは、Cognito でトークンを取らずにそれを使う。
    def initialize(base_url:, token_url:, client_id:, client_secret:, token:)
      @base_url = base_url
      @token_url = token_url
      @client_id = client_id
      @client_secret = client_secret
      @token = token
    end

    def find_request(company_id, request_id)
      get("/api/companies/#{company_id}/requests/#{request_id}")
    end

    def update_purchase_status(company_id, request_id, purchase_status_code)
      put("/api/companies/#{company_id}/requests/#{request_id}/purchase-status",
          { purchaseStatusCode: purchase_status_code })
    end

    def register_asset_intake(company_id, item_name:, quantity:, request_id:, purchase_order_id:, receipt_id:)
      post("/api/companies/#{company_id}/asset-intakes",
           { itemName: item_name, quantity: quantity, requestId: request_id,
             purchaseOrderId: purchase_order_id, receiptId: receipt_id })
    end

    def find_user(sub)
      get("/api/users/by-sub/#{ERB::Util.url_encode(sub)}")
    end

    private

    def get(path) = send_request(Net::HTTP::Get.new(uri(path)))

    def put(path, body) = send_request(json_request(Net::HTTP::Put, path, body))

    def post(path, body) = send_request(json_request(Net::HTTP::Post, path, body))

    def json_request(klass, path, body)
      request = klass.new(uri(path))
      request["Content-Type"] = "application/json"
      request.body = body.to_json
      request
    end

    def uri(path) = URI.join(@base_url, path)

    def send_request(request)
      request["Authorization"] = "Bearer #{access_token}"
      response = http(request.uri).request(request)
      case response
      when Net::HTTPNoContent then nil
      when Net::HTTPSuccess then JSON.parse(response.body)
      when Net::HTTPNotFound then raise NotFound, "#{request.method} #{request.uri.path}"
      else raise Error, "#{request.method} #{request.uri.path} returned #{response.code}"
      end
    end

    # トークンは期限の1分前まで使い回す。
    def access_token
      return @token if @token

      cache_key = "workops-api-token:#{@client_id}"
      Rails.cache.read(cache_key) || fetch_access_token.then do |body|
        Rails.cache.write(cache_key, body.fetch("access_token"), expires_in: body.fetch("expires_in").to_i - 60)
        body.fetch("access_token")
      end
    end

    def fetch_access_token
      request = Net::HTTP::Post.new(URI(@token_url))
      request.basic_auth(@client_id, @client_secret)
      request.set_form_data(grant_type: "client_credentials", scope: SCOPES.join(" "))
      response = http(request.uri).request(request)
      raise Error, "token endpoint returned #{response.code}" unless response.is_a?(Net::HTTPSuccess)

      JSON.parse(response.body)
    end

    def http(uri)
      Net::HTTP.new(uri.host, uri.port).tap do |http|
        http.use_ssl = uri.scheme == "https"
        http.open_timeout = 5
        http.read_timeout = 10
      end
    end
  end
end
