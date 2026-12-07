# どの入口も、購買 Web の利用者のアクセストークンを確かめ、購買の権限を持つ写しを current_user にする。
class ApplicationController < ActionController::API
  before_action :authenticate!

  rescue_from(Purchasing::NotFound) { |error| render json: { error: error.message }, status: :not_found }
  rescue_from(Purchasing::Forbidden) { |error| render json: { error: error.message }, status: :forbidden }
  rescue_from(Purchasing::Error) { |error| render json: { error: error.message }, status: :unprocessable_content }

  private

  attr_reader :current_user

  def authenticate!
    token = request.authorization.to_s[/\ABearer (.+)\z/, 1]
    claims = token && Cognito::AccessTokenVerifier.from_env.verify(token)
    @current_user = claims && UserCopyLoader.new(Workops::ApiClient.from_env).load(claims)
    head :unauthorized unless @current_user
  rescue Cognito::AccessTokenVerifier::InvalidToken
    head :unauthorized
  end

  def find_order
    PurchaseOrder.of_company(current_user.company_id).find_by(id: params[:id]) or
      raise Purchasing::NotFound, "発注が見つかりません。"
  end
end
