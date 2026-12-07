# トークンの利用者を、WorkOps の写しで表す。写しがないか、ログインより古ければ取り直す。
class CurrentUserResolver
  def initialize(api_client: Workops::ApiClient.default)
    @api_client = api_client
  end

  # @return [User, nil] 購買の権限がない利用者は nil
  def resolve(claims)
    user = User.find_by(cognito_sub: claims.fetch("sub"))
    logged_in_at = Time.zone.at(claims.fetch("auth_time", claims.fetch("iat")))
    user = sync(claims.fetch("sub"), user) if user.nil? || user.synced_at < logged_in_at
    user if user&.purchase_staff?
  end

  private

  def sync(sub, user)
    copy = @api_client.find_user(sub)
    user ||= User.new(cognito_sub: sub)
    user.update!(company_id: copy.fetch("companyId"), name: copy.fetch("name"), email: copy.fetch("email"),
                 permission_set_codes: copy.fetch("permissionSetCodes"), synced_at: Time.current)
    user
  rescue Workops::ApiClient::NotFound
    nil
  end
end
