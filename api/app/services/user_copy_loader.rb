# トークンの利用者を、WorkOps の利用者の写しで表す。写しがないか、ログインより古ければ workops-api から写し直す。
class UserCopyLoader
  def initialize(api_client)
    @api_client = api_client
  end

  # @return [User, nil] 購買の権限がない利用者は nil
  def load(claims)
    user = User.find_by(cognito_sub: claims.fetch("sub"))
    logged_in_at = Time.zone.at(claims.fetch("auth_time"))
    user = copy_from_workops(claims.fetch("sub"), user) if user.nil? || user.copied_at < logged_in_at
    user if user&.purchase_staff?
  end

  private

  def copy_from_workops(sub, user)
    copy = @api_client.find_user(sub)
    user ||= User.new(cognito_sub: sub)
    user.update!(company_id: copy.fetch("companyId"), name: copy.fetch("name"), email: copy.fetch("email"),
                 permission_set_codes: copy.fetch("permissionSetCodes"), copied_at: Time.current)
    user
  rescue Workops::ApiClient::NotFound
    nil
  end
end
