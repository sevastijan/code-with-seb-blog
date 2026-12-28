# A fake cloud: every "server" is a file named after the resource id.
# Creating one takes a moment, like a real API call. No account is needed.
terraform {
  backend "s3" {
    bucket                      = "tfstate"
    key                         = "app/terraform.tfstate"
    region                      = "us-east-1"
    use_path_style              = true
    skip_credentials_validation = true
    skip_requesting_account_id  = true
    skip_metadata_api_check     = true
  }
}

variable "cloud" { type = string }
variable "server_count" { type = number }
variable "seconds" {
  type    = number
  default = 1
}

resource "terraform_data" "server" {
  count = var.server_count
  input = { cloud = var.cloud, seconds = var.seconds }

  provisioner "local-exec" {
    command = "sleep ${self.input.seconds}; touch ${self.input.cloud}/${self.id}"
  }
  provisioner "local-exec" {
    when    = destroy
    command = "rm -f ${self.input.cloud}/${self.id}"
  }
}
