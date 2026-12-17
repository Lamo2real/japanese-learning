terraform {
  required_version = ">= 1.9"
  required_providers {
    aws    = { source = "hashicorp/aws", version = "~> 5.80" }
    random = { source = "hashicorp/random", version = "~> 3.6" }
  }
  # Bucket is passed at init: terraform init -backend-config="bucket=<state_bucket from bootstrap>"
  backend "s3" {
    key          = "kana-path/terraform.tfstate"
    region       = "eu-north-1"
    use_lockfile = true
  }
}

provider "aws" {
  region = var.region
  default_tags {
    tags = { app = "kana-path" }
  }
}

# CloudFront-scoped WAF must be created in us-east-1.
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"
  default_tags {
    tags = { app = "kana-path" }
  }
}

variable "region" {
  type    = string
  default = "eu-north-1"
}

variable "lambda_zip" {
  type        = string
  description = "Path to the built backend zip (see .github/workflows/ci.yml)"
  default     = "../build/lambda.zip"
}

locals {
  name = "kana-path"
}

data "aws_caller_identity" "me" {}

variable "admin_emails" {
  description = "Comma-separated emails of admins (set from the ADMIN_EMAILS GitHub repo variable)"
  type        = string
  default     = ""
}

locals {
  admin_emails = compact([for e in split(",", var.admin_emails) : trimspace(e)])
}

resource "aws_budgets_budget" "monthly" {
  count        = length(local.admin_emails) > 0 ? 1 : 0
  name         = "${local.name}-monthly"
  budget_type  = "COST"
  limit_amount = "25"
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 80
    threshold_type             = "PERCENTAGE"
    notification_type          = "FORECASTED"
    subscriber_email_addresses = local.admin_emails
  }
  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    notification_type          = "ACTUAL"
    subscriber_email_addresses = local.admin_emails
  }
}
