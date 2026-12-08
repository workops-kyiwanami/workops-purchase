output "api_url" {
  description = "購買 Web の API_BASE_URL に入れる"
  value       = aws_apigatewayv2_api.api.api_endpoint
}

output "workops_web_url" {
  description = "購買 Web の WORKOPS_WEB_URL に入れる（共通ヘッダーから WorkOps へのリンク）"
  value       = data.aws_ssm_parameter.workops_url.insecure_value
}

output "ecr_repository_url" {
  value = aws_ecr_repository.api.repository_url
}

output "ecs_cluster" {
  value = aws_ecs_cluster.purchase.name
}

output "ecs_service" {
  value = aws_ecs_service.api.name
}

output "cognito_web_client_id" {
  description = "購買 Web の COGNITO_CLIENT_ID に入れる"
  value       = aws_cognito_user_pool_client.web.id
}

output "cognito_domain_base_url" {
  value = nonsensitive(data.aws_ssm_parameter.hosted_ui_domain_base_url.value)
}

output "cognito_web_client_secret" {
  description = "購買 Web の COGNITO_CLIENT_SECRET に入れる（wrangler pages secret put）"
  value       = aws_cognito_user_pool_client.web.client_secret
  sensitive   = true
}
