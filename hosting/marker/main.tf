# Rehearse the state backend without any cloud provider or provisioner.
terraform {
  required_version = "= 1.17.3"

  backend "s3" {
    endpoints                   = { s3 = "https://lon1.digitaloceanspaces.com" }
    region                      = "us-east-1"
    key                         = "marker.tfstate"
    encrypt                     = true
    use_lockfile                = true
    skip_credentials_validation = true
    skip_requesting_account_id  = true
    skip_metadata_api_check     = true
    skip_region_validation      = true
    skip_s3_checksum            = true
  }
}

variable "run" {
  type = string
}

resource "terraform_data" "marker" {
  input = var.run
}
