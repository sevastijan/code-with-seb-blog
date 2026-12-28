mock_provider "aws" {}

variables {
  name = "invoices"
}

run "public_access_is_blocked" {
  command = plan
  assert {
    condition     = aws_s3_bucket_public_access_block.this.block_public_policy
    error_message = "The bucket must block public policies."
  }
}

run "no_expiry_by_default" {
  command = plan
  assert {
    condition     = length(aws_s3_bucket_lifecycle_configuration.this) == 0
    error_message = "Files must not expire unless the caller asks for it."
  }
}

run "bad_name_is_rejected" {
  command = plan
  variables {
    name = "Invoices!"
  }
  expect_failures = [var.name]
}
