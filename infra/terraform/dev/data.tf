# 購買専用の RDS（MySQL）。パスワードは RDS が Secrets Manager で持つ。
resource "aws_db_subnet_group" "db" {
  name       = "${local.prefix}-db"
  subnet_ids = local.db_subnet_ids
}

resource "aws_db_instance" "db" {
  identifier                  = "${local.prefix}-db"
  engine                      = "mysql"
  engine_version              = "8.4"
  instance_class              = "db.t4g.micro"
  allocated_storage           = 20
  storage_type                = "gp3"
  storage_encrypted           = true
  db_name                     = "purchase"
  username                    = "purchase_admin"
  manage_master_user_password = true
  db_subnet_group_name        = aws_db_subnet_group.db.name
  vpc_security_group_ids      = [aws_security_group.db.id]
  publicly_accessible         = false
  multi_az                    = false
  skip_final_snapshot         = true
  deletion_protection         = false
  backup_retention_period     = 1
}

# 採用した見積の見積書。
resource "aws_s3_bucket" "quotes" {
  bucket_prefix = "${local.prefix}-quotes-"
  force_destroy = true
}

resource "aws_s3_bucket_public_access_block" "quotes" {
  bucket                  = aws_s3_bucket.quotes.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "quotes" {
  bucket = aws_s3_bucket.quotes.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# WorkOps の承認を受け取るキュー。WorkOps は送信だけ、購買は受信と削除だけを持つ。
resource "aws_sqs_queue" "approval_dead_letter" {
  name                      = "${local.prefix}-approval-dead-letter"
  message_retention_seconds = 1209600
}

resource "aws_sqs_queue" "approval" {
  name                       = "${local.prefix}-approval"
  visibility_timeout_seconds = 120
  message_retention_seconds  = 1209600
  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.approval_dead_letter.arn
    maxReceiveCount     = 5
  })
}

resource "aws_ssm_parameter" "approval_queue_url" {
  name  = "${local.parameter_prefix}/purchase/approval-queue-url"
  type  = "String"
  value = aws_sqs_queue.approval.url
}

resource "aws_ssm_parameter" "web_url" {
  name  = "${local.parameter_prefix}/purchase/web-url"
  type  = "String"
  value = var.web_url
}

resource "aws_ssm_parameter" "approval_queue_arn" {
  name  = "${local.parameter_prefix}/purchase/approval-queue-arn"
  type  = "String"
  value = aws_sqs_queue.approval.arn
}
