# Cloudflare Pages の購買 Web に、環境変数とシークレットを入れる。dev を立ち上げるたびに手元で実行する。
# プロジェクトは Cloudflare のダッシュボードで GitHub と連携して作る（README の手順）。
# 前提: npx wrangler login 済み、aws sso login --profile amazon-connect 済み。
# Terraform の出力とシークレットは画面に出さず、そのまま wrangler に渡す。
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$env:AWS_PROFILE = "amazon-connect"

Push-Location (Join-Path $root "infra/terraform/dev")
$apiUrl = terraform output -raw api_url
$workopsWebUrl = terraform output -raw workops_web_url
$domain = terraform output -raw cognito_domain_base_url
$clientId = terraform output -raw cognito_web_client_id
$clientSecret = terraform output -raw cognito_web_client_secret
Pop-Location

Push-Location (Join-Path $root "web")
$sessionSecret = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
$values = @{
  API_BASE_URL            = $apiUrl
  WORKOPS_WEB_URL         = $workopsWebUrl
  COGNITO_DOMAIN_BASE_URL = $domain
  COGNITO_CLIENT_ID       = $clientId
  COGNITO_CLIENT_SECRET   = $clientSecret
  SESSION_SECRET          = $sessionSecret
}
foreach ($name in $values.Keys) {
  $values[$name] | npx wrangler pages secret put $name --project-name workops-purchase
}
Pop-Location
Write-Host "Cloudflare Pages の workops-purchase に環境変数を入れました。"
