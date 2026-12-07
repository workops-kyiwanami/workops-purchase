# 購買の dev 環境。WorkOps の基盤から VPC・サブネット・User Pool を SSM 経由で借り、それ以外は購買が持つ。
terraform {
  required_version = ">= 1.10"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
  # bucket は bootstrap の出力を -backend-config で渡す。
  backend "s3" {
    key          = "dev/terraform.tfstate"
    region       = "ap-northeast-1"
    use_lockfile = true
  }
}

provider "aws" {
  region = "ap-northeast-1"
  default_tags {
    tags = {
      app   = "workops-purchase"
      stage = var.stage
    }
  }
}

variable "stage" {
  type    = string
  default = "dev"
}

variable "web_url" {
  description = "Cloudflare Pages の購買 Web の URL（ログインのコールバック先）"
  type        = string
  default     = "https://workops-purchase.pages.dev"
}

variable "api_desired_count" {
  description = "イメージを ECR に push するまでは 0"
  type        = number
  default     = 1
}

data "aws_region" "current" {}

locals {
  prefix           = "workops-${var.stage}-purchase"
  parameter_prefix = "/workops/${var.stage}"
}

# --- WorkOps の基盤から借りる値 ---
data "aws_ssm_parameter" "vpc_id" { name = "${local.parameter_prefix}/foundation/vpc-id" }
data "aws_ssm_parameter" "app_subnet" {
  for_each = toset(["app-1", "app-2"])
  name     = "${local.parameter_prefix}/foundation/subnets/${each.key}/id"
}
data "aws_ssm_parameter" "db_subnet" {
  for_each = toset(["db-1", "db-2"])
  name     = "${local.parameter_prefix}/foundation/subnets/${each.key}/id"
}
data "aws_ssm_parameter" "user_pool_id" { name = "${local.parameter_prefix}/identity/user-pool-id" }
data "aws_ssm_parameter" "hosted_ui_domain_base_url" { name = "${local.parameter_prefix}/identity/hosted-ui-domain-base-url" }
data "aws_ssm_parameter" "api_resource_server_identifier" { name = "${local.parameter_prefix}/identity/api-resource-server-identifier" }
data "aws_ssm_parameter" "workops_url" { name = "${local.parameter_prefix}/web-delivery/cloudfront-https-url" }

locals {
  vpc_id          = data.aws_ssm_parameter.vpc_id.value
  app_subnet_ids  = [for subnet in data.aws_ssm_parameter.app_subnet : subnet.value]
  db_subnet_ids   = [for subnet in data.aws_ssm_parameter.db_subnet : subnet.value]
  user_pool_id    = data.aws_ssm_parameter.user_pool_id.value
  resource_server = data.aws_ssm_parameter.api_resource_server_identifier.value
}

data "aws_vpc" "foundation" {
  id = local.vpc_id
}
