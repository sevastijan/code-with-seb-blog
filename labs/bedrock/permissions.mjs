/**
 * Checks Bedrock policies locally with an open source IAM simulator. No AWS account, no request to AWS.
 *
 * AWS documents that one call through an inference profile is authorized several times: for the profile,
 * for the model in the calling Region, for the model in the destination, and for the project (a call
 * that names none runs in the default project). Every check has to pass.
 * This script builds those checks from the documentation and evaluates the policies in ./policies.
 *
 * The simulator does not know the documented ARN without a Region (arn:aws:bedrock:::foundation-model/...),
 * so the empty Region is written as "unspecified" on both sides before the comparison.
 */
import { readFileSync } from 'node:fs'
import { runSimulation } from '@cloud-copilot/iam-simulate'

const ACCOUNT = '111122223333'
const REGION = 'eu-central-1'
const VPCE = 'vpce-0123456789abcdef0'
/** Destinations of the eu. profile of Claude Haiku 5.5 from Frankfurt, from its model card. */
const EUROPE = ['eu-central-1', 'eu-north-1', 'eu-south-1', 'eu-south-2', 'eu-west-1', 'eu-west-3']

/** @param {string} name file in ./policies @returns {object} the policy, with the empty Region made explicit */
const read = (name) =>
  JSON.parse(
    readFileSync(new URL(`./policies/${name}.json`, import.meta.url), 'utf8').replaceAll(
      'arn:aws:bedrock:::foundation-model',
      'arn:aws:bedrock:unspecified::foundation-model',
    ),
  )

/**
 * Lists the authorization checks behind one model call.
 * @param {{profile?: string, model: string}} call inference profile (or none) and the model behind it
 * @returns {{resource: string, context: Record<string, string>}[]}
 */
function checksFor({ profile, model }) {
  const inRegion = (region) => `arn:aws:bedrock:${region}::foundation-model/${model}`
  // The documentation does not print the ARN of the default project, so "default" is an assumption.
  const project = {
    resource: `arn:aws:bedrock:${REGION}:${ACCOUNT}:project/default`,
    context: { 'aws:RequestedRegion': REGION },
  }
  if (!profile) return [{ resource: inRegion(REGION), context: { 'aws:RequestedRegion': REGION } }, project]
  const profileArn = `arn:aws:bedrock:${REGION}:${ACCOUNT}:inference-profile/${profile}`
  const regions = profile.startsWith('global.') ? [REGION, 'unspecified'] : EUROPE
  return [
    { resource: profileArn, context: { 'aws:RequestedRegion': REGION } },
    ...regions.map((region) => ({
      resource: inRegion(region),
      context: { 'aws:RequestedRegion': region, 'bedrock:InferenceProfileArn': profileArn },
    })),
    project,
  ]
}

/**
 * Evaluates one call against an identity policy and an optional service control policy.
 * @param {object} options
 * @returns {Promise<string>} "allowed", or the first check that failed
 */
async function evaluate({ policy, scp, call, stream = false, vpce }) {
  for (const { resource, context } of checksFor(call)) {
    const response = await runSimulation(
      {
        request: {
          principal: `arn:aws:iam::${ACCOUNT}:role/assistant-task`,
          action: stream ? 'bedrock:InvokeModelWithResponseStream' : 'bedrock:InvokeModel',
          resource: { resource, accountId: ACCOUNT },
          contextVariables: { ...context, ...(vpce ? { 'aws:SourceVpce': vpce } : {}) },
        },
        identityPolicies: [{ name: policy, policy: read(policy) }],
        serviceControlPolicies: scp ? [{ orgIdentifier: 'root', policies: [{ name: scp, policy: read(scp) }] }] : [],
        resourceControlPolicies: [],
      },
      {},
    )
    const result = response.overallResult
    if (response.resultType === 'error' || !result) throw new Error(JSON.stringify(response, null, 2))
    if (result !== 'Allowed') return `${result} at ${resource.split(':').slice(3).join(':')} (${context['aws:RequestedRegion']})`
  }
  return 'allowed'
}

const sonnet = { profile: 'global.anthropic.claude-sonnet-5-6', model: 'anthropic.claude-sonnet-5-6' }
const haiku = { profile: 'eu.anthropic.claude-haiku-5-5', model: 'anthropic.claude-haiku-5-5' }
const haikuGlobal = { profile: 'global.anthropic.claude-haiku-5-5', model: 'anthropic.claude-haiku-5-5' }
const opus = { profile: 'global.anthropic.claude-opus-5-6', model: 'anthropic.claude-opus-5-6' }

/** Description, what to evaluate, expected answer. */
const cases = [
  ['global profile, statement for the profile only', { policy: 'global-one-statement', call: sonnet }, false],
  ['global profile, profile and own Region', { policy: 'global-two-statements', call: sonnet }, false],
  ['global profile, all model checks, no project', { policy: 'global-without-project', call: sonnet }, false],
  ['global profile, all four statements', { policy: 'global-complete', call: sonnet }, true],
  ['the same policy, model called without the profile', { policy: 'global-complete', call: { model: sonnet.model } }, false],
  ['the same policy, a more expensive model', { policy: 'global-complete', call: opus }, false],
  ['bedrock:* on everything, a more expensive model', { policy: 'everything', call: opus }, true],
  ['InvokeModel only, plain call', { policy: 'global-without-streaming', call: sonnet }, true],
  ['InvokeModel only, streaming call', { policy: 'global-without-streaming', call: sonnet, stream: true }, false],
  ['organization allows two Regions', { policy: 'global-complete', scp: 'scp-regions', call: sonnet }, false],
  ['two Regions and "unspecified"', { policy: 'global-complete', scp: 'scp-regions-unspecified', call: sonnet }, true],
  ['two Regions, any profile is an exception', { policy: 'global-complete', scp: 'scp-regions-profile-exception', call: sonnet }, true],
  ['Europe only, European profile', { policy: 'europe-only', call: haiku }, true],
  ['Europe only, global profile', { policy: 'europe-only', call: haikuGlobal }, false],
  ['Europe only, organization allows two Regions', { policy: 'europe-only', scp: 'scp-regions', call: haiku }, false],
  ['two Regions, eu. profiles are an exception', { policy: 'europe-only', scp: 'scp-regions-europe-profile-exception', call: haiku }, true],
  ['the same exception, global profile, wide role', { policy: 'everything', scp: 'scp-regions-europe-profile-exception', call: haikuGlobal }, false],
  ['my endpoint only, call through it', { policy: 'only-from-my-vpc', call: haiku, vpce: VPCE }, true],
  ['my endpoint only, stolen credentials elsewhere', { policy: 'only-from-my-vpc', call: haiku }, false],
]

let wrong = 0
for (const [name, options, expected] of cases) {
  const result = await evaluate(options)
  const ok = (result === 'allowed') === expected
  if (!ok) wrong += 1
  console.log(`${ok ? 'ok   ' : 'WRONG'} ${name}: ${result}`)
}
console.log(`${cases.length - wrong} of ${cases.length} as expected`)
process.exitCode = wrong ? 1 : 0
