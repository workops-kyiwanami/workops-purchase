# トークンの利用者を、WorkOps の利用者の写しで表す。写しがないか、ログインより古ければ workops-api から写し直す。
class UserCopyLoader
  def initialize(api_client)
    @api_client = api_client
  end

  # @return [User, nil] 購買の権限がない利用者は nil
  def load(claims)
    user = User.find_by(cognito_sub: claims.fetch("sub"))
    logged_in_at = Time.zone.at(claims.fetch("auth_time"))
    user = copy_from_workops(claims.fetch("sub")) if user.nil? || user.copied_at < logged_in_at
    user if user&.purchase_staff?
  end

  private

  # 画面の共通部分と各画面が同時に呼ぶため、同じ利用者の写しを同時に作っても重複しないように upsert する。
  def copy_from_workops(sub)
    copy = @api_client.find_user(sub)
    User.upsert({ cognito_sub: sub, company_id: copy.fetch("companyId"), name: copy.fetch("name"),
                  email: copy.fetch("email"), permission_set_codes: copy.fetch("permissionSetCodes"),
                  copied_at: Time.current })
    User.find_by!(cognito_sub: sub)
  rescue Workops::ApiClient::NotFound
    nil
  end
end
