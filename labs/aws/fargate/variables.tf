variable "name" {
  description = "Prefix for every resource name."
  type        = string
  default     = "assistant"
}

variable "image" {
  description = "Image with a digest, so that a task never starts with different code under the same tag."
  type        = string

  validation {
    condition     = can(regex("@sha256:[0-9a-f]{64}$", var.image))
    error_message = "Pin the image by digest: repository@sha256:..."
  }
}

variable "longest_answer_seconds" {
  description = "Longest streamed answer the service promises to finish. Every timeout below is derived from it."
  type        = number
  default     = 180

  validation {
    condition     = var.longest_answer_seconds > 0 && var.longest_answer_seconds <= 3540
    error_message = "The load balancer can wait at most 3600 seconds, so keep a minute of reserve."
  }
}

variable "silence_seconds" {
  description = "Longest pause without a byte in a stream, for example while the model thinks or a tool runs."
  type        = number
  default     = 90
}

variable "vpc_id" { type = string }
variable "public_subnet_ids" { type = list(string) }
variable "task_subnet_ids" { type = list(string) }
variable "certificate_arn" { type = string }
variable "secret_arn" {
  description = "Secrets Manager secret with the provider's API key."
  type        = string
}
variable "github_repository" {
  description = "Repository allowed to deploy, as it stands in the sub claim: owner/name, or owner@id/name@id for a repository created after 15 July 2026."
  type        = string
}
