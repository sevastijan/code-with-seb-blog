/**
 * What the network around two small Fargate tasks costs a month before the first request,
 * and when a VPC endpoint pays for itself. List prices from prices.json.
 */
import { readFileSync } from 'node:fs'

const price = JSON.parse(readFileSync(new URL('./prices.json', import.meta.url)))
const HOURS = 730
const AZS = 2
const TASKS = 2

const tasks = TASKS * HOURS * (0.5 * price.fargateArm.vcpuHour + price.fargateArm.gbHour)
const balancer = HOURS * price.alb.hour
const ip = (count) => count * HOURS * price.vpc.publicIpv4Hour
const nat = (count) => count * HOURS * price.nat.hour + ip(count)
const endpoints = (count) => count * AZS * HOURS * price.vpc.interfaceEndpointHour
const usd = (value) => `$${value.toFixed(2)}`

console.log('two tasks', usd(tasks), '| load balancer', usd(balancer), '| its 2 addresses', usd(ip(AZS)))
console.log('one NAT gateway with its address', usd(nat(1)), '| one interface endpoint in 2 zones', usd(endpoints(1)))

/** Network part only: what changes between the layouts. */
const layouts = {
  'public subnets, a public address per task': ip(TASKS),
  'private subnets, one NAT gateway': nat(1),
  'private subnets, NAT gateway per zone': nat(AZS),
  'private subnets, 5 interface endpoints, no NAT': endpoints(5),
  'NAT gateway per zone and 5 interface endpoints': nat(AZS) + endpoints(5),
}
for (const [name, network] of Object.entries(layouts)) {
  const total = tasks + balancer + ip(AZS) + network
  console.log(name, '| network', usd(network), '| total', usd(total), '| tasks are', `${Math.round((100 * tasks) / total)}%`)
}

const saved = price.nat.gb - price.vpc.interfaceEndpointGb
console.log('an endpoint next to an existing NAT pays from', Math.ceil(endpoints(1) / saved), 'GB a month')

/** Assumed size of one model call on the wire, both directions. */
const callKb = 32 + 150
const perMillion = (callKb * 1e6) / 1e6 // GB for a million calls, decimal units
console.log('a million model calls move', perMillion, 'GB: NAT', usd(perMillion * price.nat.gb), '| endpoint', usd(perMillion * price.vpc.interfaceEndpointGb))

/** Image pulls: layers come from S3, so a free gateway endpoint takes them off the NAT. */
const pulls = 20 * 22 * TASKS // deployments a day, working days, tasks
const imageGb = 0.5
console.log(pulls, 'pulls of', imageGb, 'GB: NAT', usd(pulls * imageGb * price.nat.gb))

/** Logging every prompt and answer against logging one line of numbers. */
for (const [name, kb] of [['prompt and answer', 34], ['one line of numbers', 0.5]]) {
  const gb = kb // a million calls, KB per call -> GB
  const month = gb * price.logs.ingestGb
  const kept = (months) => gb * price.logs.storeGbMonth * months
  console.log(name, gb, 'GB per million calls: ingest', usd(month), '| storage after 24 months without retention', usd(kept(24)), 'a month | with 30 days', usd(kept(1)))
}
console.log('cross-zone, 1 TB one way', usd(1000 * 2 * price.crossAz.gbEachDirection))
