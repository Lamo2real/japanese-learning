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
