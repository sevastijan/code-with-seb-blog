# Runs without an AWS account: every resource and data source comes from the mocked provider.
mock_provider "aws" {
  mock_data "aws_caller_identity" { defaults = { account_id = "111122223333" } }
  mock_data "aws_region" { defaults = { region = "eu-central-1" } }
  mock_data "aws_iam_policy_document" { defaults = { json = "{\"Version\":\"2012-10-17\",\"Statement\":[]}" } }
  mock_data "aws_iam_openid_connect_provider" {
    defaults = { arn = "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com" }
  }
  mock_resource "aws_iam_role" { defaults = { arn = "arn:aws:iam::111122223333:role/mock" } }
  mock_resource "aws_lb" {
    defaults = {
      arn        = "arn:aws:elasticloadbalancing:eu-central-1:111122223333:loadbalancer/app/assistant/0123456789abcdef"
      arn_suffix = "app/assistant/0123456789abcdef"
    }
  }
  mock_resource "aws_lb_target_group" {
    defaults = {
      arn        = "arn:aws:elasticloadbalancing:eu-central-1:111122223333:targetgroup/assistant/0123456789abcdef"
      arn_suffix = "targetgroup/assistant/0123456789abcdef"
    }
  }
  mock_resource "aws_lb_listener" {
    defaults = {
      arn = "arn:aws:elasticloadbalancing:eu-central-1:111122223333:listener/app/assistant/0123456789abcdef/0123456789abcdef"
    }
  }
  mock_resource "aws_ecs_task_definition" {
    defaults = { arn = "arn:aws:ecs:eu-central-1:111122223333:task-definition/assistant:1" }
  }
  mock_resource "aws_ecs_cluster" {
    defaults = { id = "arn:aws:ecs:eu-central-1:111122223333:cluster/assistant" }
  }
}

variables {
  image             = "111122223333.dkr.ecr.eu-central-1.amazonaws.com/assistant@sha256:0000000000000000000000000000000000000000000000000000000000000000"
  vpc_id            = "vpc-0123456789abcdef0"
  public_subnet_ids = ["subnet-0000000000000000a", "subnet-0000000000000000b"]
  task_subnet_ids   = ["subnet-0000000000000000c", "subnet-0000000000000000d"]
  certificate_arn   = "arn:aws:acm:eu-central-1:111122223333:certificate/00000000-0000-0000-0000-000000000000"
  secret_arn        = "arn:aws:secretsmanager:eu-central-1:111122223333:secret:provider-key-AbCdEf"
  github_repository = "example/assistant"
}

run "a_deploy_waits_for_the_longest_answer" {
  assert {
    condition     = tonumber(aws_lb_target_group.this.deregistration_delay) >= var.longest_answer_seconds
    error_message = "The old task is stopped before its longest answer ends."
  }
  assert {
    condition     = aws_lb.this.idle_timeout > var.silence_seconds
    error_message = "The load balancer closes a stream during the model's longest pause."
  }
}

run "a_failed_version_goes_back" {
  assert {
    condition     = one(aws_ecs_service.this.deployment_circuit_breaker).rollback
    error_message = "A version that never becomes healthy has to roll back."
  }
  assert {
    condition     = aws_ecs_service.this.deployment_minimum_healthy_percent == 100
    error_message = "The old version has to keep full capacity during a deployment."
  }
}

run "a_task_is_not_reachable_from_the_internet" {
  assert {
    condition     = one(aws_ecs_service.this.network_configuration).assign_public_ip == false
    error_message = "Tasks run in private subnets here."
  }
  assert {
    condition     = aws_vpc_security_group_ingress_rule.from_balancer.cidr_ipv4 == null
    error_message = "Only the load balancer's security group may reach a task."
  }
}

run "the_key_is_a_reference" {
  assert {
    condition     = jsondecode(aws_ecs_task_definition.this.container_definitions)[0].secrets[0].valueFrom == var.secret_arn
    error_message = "The API key has to come from Secrets Manager."
  }
  assert {
    condition     = !can(jsondecode(aws_ecs_task_definition.this.container_definitions)[0].environment)
    error_message = "Plain environment values end up in the task definition, readable by anyone who can describe it."
  }
}

run "only_production_can_deploy" {
  assert {
    condition = (
      jsondecode(aws_iam_role.deploy.assume_role_policy).Statement[0].Condition.StringEquals["token.actions.githubusercontent.com:sub"]
      == "repo:example/assistant:environment:production"
    )
    error_message = "A branch or a pull request must not be able to assume the deploy role."
  }
}

run "a_tag_is_not_enough" {
  command = plan
  variables {
    image = "111122223333.dkr.ecr.eu-central-1.amazonaws.com/assistant:latest"
  }
  expect_failures = [var.image]
}
