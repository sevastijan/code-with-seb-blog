/**
 * Monthly cost of an endpoint that waits for a model: Lambda Event Functions, Lambda Web Functions
 * and Fargate behind a load balancer. List prices from prices.json; the workload below is assumed.
 */
import { readFileSync } from 'node:fs'

const price = JSON.parse(readFileSync(new URL('./prices.json', import.meta.url)))

/** Assumptions. Change them to your own numbers. */
export const workload = {
  secondsOpen: 20, // how long one streamed answer keeps the request open
  cpuSeconds: 0.2, // CPU used by one request, the value AWS uses in its own streaming example
  eventMemoryGb: 0.5, // memory of the Event Function
  webMemoryGb: 0.5, // memory one Web Function environment uses, as in the AWS example
  webRequestsPerEnv: 32, // average requests open in one environment, half of the default limit
  busyHours: 220, // hours a month with traffic: 10 hours on 22 days
  taskVcpu: 0.5,
  taskGb: 1,
  minTasks: 2, // one per Availability Zone
  targetCpu: 0.6, // autoscaling target
}

const HOURS = 730

/** @param {number} requests requests a month @param {typeof workload} w @returns {number} USD a month */
export const eventFunction = (requests, w = workload) =>
  requests * (price.lambda.eventRequest + w.secondsOpen * w.eventMemoryGb * price.lambda.eventGbSecondArm)

/** @param {number} requests requests a month @param {typeof workload} w @returns {number} USD a month */
export function webFunction(requests, w = workload) {
  const open = (requests * w.secondsOpen) / (w.busyHours * 3600)
  const environments = Math.max(1, Math.ceil(open / w.webRequestsPerEnv))
  const memory = environments * w.busyHours * 3600 * w.webMemoryGb * price.lambda.webGbSecond
  return requests * (price.lambda.webRequest + w.cpuSeconds * price.lambda.webVcpuSecond) + memory
}

/** @param {number} requests requests a month @param {typeof workload} w @returns {number} USD a month */
export function fargate(requests, w = workload) {
  const vcpu = (requests * w.cpuSeconds) / (w.busyHours * 3600)
  const tasks = Math.max(w.minTasks, Math.ceil(vcpu / w.targetCpu / w.taskVcpu))
  const taskHours = tasks * w.busyHours + w.minTasks * (HOURS - w.busyHours)
  const task = w.taskVcpu * price.fargateArm.vcpuHour + w.taskGb * price.fargateArm.gbHour
  // 3,000 active connections a minute are one LCU; other LCU dimensions stay lower here.
  const lcu = (requests * w.secondsOpen) / (w.busyHours * 3600) / 3000
  const balancer = HOURS * price.alb.hour + w.busyHours * lcu * price.alb.lcuHour
  const addresses = (taskHours + 2 * HOURS) * price.vpc.publicIpv4Hour
  return taskHours * task + balancer + addresses
}

/**
 * First volume at which one option stops being the cheaper one.
 * @param {(n: number) => number} a cheaper at low volume
 * @param {(n: number) => number} b cheaper at high volume
 * @returns {number} requests a month, rounded to a thousand; Infinity if it never happens below 200M
 */
export function crossover(a, b) {
  for (let n = 1000; n < 200e6; n += Math.max(1000, Math.round(n / 1000) * 10)) if (a(n) > b(n)) return n
  return Infinity
}

const usd = (value) => `$${value.toFixed(value < 10 ? 2 : 0)}`
if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('requests/month | event | web | fargate')
  for (const n of [10e3, 100e3, 500e3, 1e6, 5e6, 20e6]) {
    console.log([n.toLocaleString('en-US'), usd(eventFunction(n)), usd(webFunction(n)), usd(fargate(n))].join(' | '))
  }
  console.log('event > web from', crossover(eventFunction, webFunction))
  console.log('event > fargate from', crossover(eventFunction, fargate))
  console.log('web > fargate from', crossover(webFunction, fargate))
  for (const secondsOpen of [2, 20, 60]) {
    const w = { ...workload, secondsOpen }
    console.log(`open ${secondsOpen}s, 1M requests:`, usd(eventFunction(1e6, w)), usd(webFunction(1e6, w)), usd(fargate(1e6, w)))
  }
  const w = { ...workload, cpuSeconds: 1 }
  console.log('1 s of CPU, 1M requests:', usd(eventFunction(1e6, w)), usd(webFunction(1e6, w)), usd(fargate(1e6, w)))
  console.log('1 s of CPU, web > fargate from', crossover((n) => webFunction(n, w), (n) => fargate(n, w)))
}
