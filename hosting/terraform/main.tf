terraform {
  required_version = "= 1.17.3"

  backend "s3" {
    endpoints                   = { s3 = "https://lon1.digitaloceanspaces.com" }
    region                      = "us-east-1"
    key                         = "cluster.tfstate"
    encrypt                     = true
    use_lockfile                = true
    skip_credentials_validation = true
    skip_requesting_account_id  = true
    skip_metadata_api_check     = true
    skip_region_validation      = true
    skip_s3_checksum            = true
  }

  required_providers {
    digitalocean = {
      source  = "digitalocean/digitalocean"
      version = "= 2.115.0"
    }
  }
}

provider "digitalocean" {}

variable "kubernetes_version" {
  type     = string
  nullable = false
  validation {
    condition     = can(regex("^1[.]36[.][0-9]+-do[.][0-9]+$", var.kubernetes_version))
    error_message = "Select a supported full DOKS 1.36 patch slug for LON1."
  }
}

variable "operator_ipv4" {
  type      = string
  nullable  = false
  sensitive = true
  validation {
    condition     = try(cidrnetmask("${var.operator_ipv4}/32") == "255.255.255.255" && cidrhost("${var.operator_ipv4}/32", 0) == var.operator_ipv4, false)
    error_message = "Supply the operator's single canonical public IPv4 address without a prefix."
  }
}

resource "digitalocean_vpc" "music_data" {
  name     = "music-data"
  region   = "lon1"
  ip_range = "10.210.0.0/20"
}

resource "digitalocean_kubernetes_cluster" "music_data" {
  name             = "music-data"
  region           = digitalocean_vpc.music_data.region
  vpc_uuid         = digitalocean_vpc.music_data.id
  cluster_subnet   = "10.211.0.0/16"
  service_subnet   = "10.212.0.0/19"
  version          = var.kubernetes_version
  ha               = false
  auto_upgrade     = false
  surge_upgrade    = false
  skip_kube_config = true

  control_plane_firewall {
    enabled           = true
    allowed_addresses = ["${var.operator_ipv4}/32"]
  }

  maintenance_policy {
    day        = "sunday"
    start_time = "03:00"
  }

  node_pool {
    name       = "music"
    size       = "s-1vcpu-2gb"
    node_count = 1
    auto_scale = false
  }
}
