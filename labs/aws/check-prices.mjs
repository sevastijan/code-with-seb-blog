/**
 * Compares prices.json with the public AWS price list. Needs a network connection, no AWS account.
 * NAT, logs and data transfer are left out: their files are hundreds of megabytes or use other names.
 */
import { readFileSync } from 'node:fs'

const prices = JSON.parse(readFileSync(new URL('./prices.json', import.meta.url)))

/** usage type in the price list -> value in prices.json, by service */
const checks = {
  AWSLambda: {
    'EUC1-Lambda-GB-Second-ARM': prices.lambda.eventGbSecondArm,
    'EUC1-Lambda-Web-Request-ARM': prices.lambda.webRequest,
    'EUC1-Lambda-Web-vCPU-Second-ARM': prices.lambda.webVcpuSecond,
    'EUC1-Lambda-Web-Memory-GB-Second-ARM': prices.lambda.webGbSecond,
  },
  AmazonECS: {
    'EUC1-Fargate-ARM-vCPU-Hours:perCPU': prices.fargateArm.vcpuHour,
    'EUC1-Fargate-ARM-GB-Hours': prices.fargateArm.gbHour,
  },
  AWSELB: { 'EUC1-LoadBalancerUsage': prices.alb.hour, 'EUC1-LCUUsage': prices.alb.lcuHour },
  AmazonVPC: {
    'EUC1-PublicIPv4:InUseAddress': prices.vpc.publicIpv4Hour,
    'EUC1-VpcEndpoint-Hours': prices.vpc.interfaceEndpointHour,
    'EUC1-VpcEndpoint-Bytes': prices.vpc.interfaceEndpointGb,
  },
}

/**
 * Reads the first-tier on-demand prices of one service.
 * @param {string} service service code in the price list
 * @returns {Promise<{date: string, byUsage: Map<string, number[]>}>}
 */
async function priceList(service) {
  const list = await (await fetch(prices.source.replace('{service}', service))).json()
  const byUsage = new Map()
  for (const [sku, product] of Object.entries(list.products)) {
    for (const term of Object.values(list.terms.OnDemand?.[sku] ?? {})) {
      for (const tier of Object.values(term.priceDimensions)) {
        if (tier.beginRange !== '0') continue
        const usage = product.attributes.usagetype
        byUsage.set(usage, [...(byUsage.get(usage) ?? []), Number(tier.pricePerUnit.USD)])
      }
    }
  }
  return { date: list.publicationDate, byUsage }
}

let wrong = 0
for (const [service, expected] of Object.entries(checks)) {
  const { date, byUsage } = await priceList(service)
  for (const [usage, price] of Object.entries(expected)) {
    const ok = (byUsage.get(usage) ?? []).some((found) => Math.abs(found - price) < 1e-12)
    if (!ok) wrong += 1
    console.log(ok ? 'ok   ' : 'WRONG', date.slice(0, 10), usage, price, ok ? '' : byUsage.get(usage))
  }
}
process.exitCode = wrong ? 1 : 0
