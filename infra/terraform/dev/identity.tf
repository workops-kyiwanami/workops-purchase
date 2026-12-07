# 購買用の Cognito App Client を2つ持つ。Web 用は利用者のログイン、サービス用は workops-api を呼ぶため。
resource "aws_cognito_user_pool_client" "web" {
  name                                 = "${local.prefix}-web-client"
  user_pool_id                         = local.user_pool_id
  generate_secret                      = true
  allowed_oauth_flows_user_pool_client = true
  allowed_oauth_flows                  = ["code"]
  allowed_oauth_scopes                 = ["openid", "email"]
  supported_identity_providers         = ["COGNITO"]
  callback_urls                        = ["${var.web_url}/login/callback"]
  logout_urls                          = ["${var.web_url}/login"]
  explicit_auth_flows                  = ["ALLOW_REFRESH_TOKEN_AUTH"]
  access_token_validity                = 60
  id_token_validity                    = 60
  refresh_token_validity               = 30
  token_validity_units {
    access_token  = "minutes"
    id_token      = "minutes"
    refresh_token = "days"
  }
}

resource "aws_cognito_user_pool_client" "service" {
  name                                 = "${local.prefix}-service-client"
  user_pool_id                         = local.user_pool_id
  generate_secret                      = true
  allowed_oauth_flows_user_pool_client = true
  allowed_oauth_flows                  = ["client_credentials"]
  allowed_oauth_scopes = [
    for scope in ["requests.read", "requests.purchase-status", "assets.intake", "users.read"] :
    "${local.resource_server}/${scope}"
  ]
  supported_identity_providers = ["COGNITO"]
}

resource "aws_secretsmanager_secret" "app" {
  name                    = "${local.prefix}/app"
  recovery_window_in_days = 0
}

resource "random_password" "secret_key_base" {
  length  = 64
  special = false
}

resource "aws_secretsmanager_secret_version" "app" {
  secret_id = aws_secretsmanager_secret.app.id
  secret_string = jsonencode({
    SECRET_KEY_BASE           = random_password.secret_key_base.result
    WORKOPS_API_CLIENT_SECRET = aws_cognito_user_pool_client.service.client_secret
  })
}

# Managed Login は App Client ごとにブランディングがないとログイン画面を出さない。購買は Cognito の既定の見た目を使う。
resource "aws_cognito_managed_login_branding" "web" {
  user_pool_id                = local.user_pool_id
  client_id                   = aws_cognito_user_pool_client.web.id
  use_cognito_provided_values = true
}
