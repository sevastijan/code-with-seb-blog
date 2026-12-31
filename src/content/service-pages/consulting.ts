import type { ServicePage } from './types';

/** Copy of /services/consulting. */
export const consulting: ServicePage = {
  meta: {
    title: 'Technical Consulting — Senior Engineering Judgment On Demand',
    description:
      'Technical consulting for startups and scale-ups. Architecture review, AI strategy, code review, and senior engineering judgment — from someone who ships production code.',
    openGraph: {
      images: ['/og'],
      title: 'Technical Consulting — Senior Engineering Judgment On Demand',
      description:
        'Technical consulting: architecture review, AI strategy, and code review from a senior software developer who ships production code.',
    },
  },
  title: 'The hard technical calls, made with you.',
  lead: 'Architecture and code review, technology strategy, and a senior pair of hands in your codebase. From an engineer who still ships production code every week, 10+ years in.',
  offers: {
    title: 'Senior judgment',
    lead: 'Not advice from the sidelines. A senior developer in your codebase and your team.',
    items: [
      {
        title: 'Architecture review',
        text: 'An independent read of your system. I find the bottlenecks, single points of failure, and scaling risks before they become production incidents.',
        facts: {
          'Good for': 'Teams facing a scaling or reliability decision',
          Format: 'Written report, 3–5 days',
        },
      },
      {
        title: 'Code review & mentoring',
        text: 'Senior eyes on your codebase and your team, including AI-generated code. PRs, standards, and pairing on the problems your engineers have been stuck on.',
        facts: { 'Good for': 'Teams raising the quality bar', Format: 'Ongoing or per-PR' },
      },
      {
        title: 'Technology strategy',
        text: 'Build vs buy, stack selection, and a technical-debt plan that fits your reality. Decisions you can defend to your team and your board.',
        facts: { 'Good for': 'Build-vs-buy or stack decisions', Format: 'Workshop + roadmap' },
      },
      {
        title: 'Technical due diligence',
        text: 'An honest look under the hood for an investment or acquisition. What the code actually is, what the risks are, and what the pitch deck left out.',
        facts: { 'Good for': 'Investors and acquirers', Format: 'Report, per deal' },
      },
    ],
  },
  engagements: {
    title: 'How we work together',
    lead: 'Flexible arrangements matched to your stage, your needs, and your budget.',
    items: [
      {
        title: 'Embedded senior dev',
        text: 'I join your team part-time as a senior engineer: shipping code, reviewing PRs, pairing, and mentoring. Hands-on, no ivory tower.',
        facts: { Time: '10–20 hrs/week', Length: '3–12 months' },
      },
      {
        title: 'Advisory retainer',
        text: 'Strategic access on demand: regular calls, async questions, and document reviews. A senior engineer on speed dial.',
        facts: { Time: '4–8 hrs/month', Length: 'Ongoing' },
      },
      {
        title: 'Project-based',
        text: 'A focused engagement for one decision: architecture review, strategy workshop, code audit, or a due-diligence report.',
        facts: { Time: 'Full focus', Length: '2–5 days' },
      },
    ],
  },
  promises: {
    title: 'Consultants are easy to hire and hard to trust. Here is how I earn it.',
    items: [
      {
        title: 'Hands on the code, not the sidelines',
        text: 'I open PRs and pair on hard problems. Advice is cheap when nobody has to ship it, so I do both.',
      },
      {
        title: 'A peer, not an overseer',
        text: 'I read the history and the constraints first, then propose changes with your team, not over their heads.',
      },
      {
        title: 'Honest, even when it costs me the deal',
        text: 'If the right answer is “don’t build this” or “you don’t need me”, that is what you will hear.',
      },
      {
        title: 'Recommendations you can act on',
        text: 'Written findings with clear priorities and the real trade-offs, not a vague slide deck.',
      },
      {
        title: 'Ramp in days, not weeks',
        text: 'I understand your architecture fast and start contributing meaningfully in the first week.',
      },
      {
        title: 'No lock-in by design',
        text: 'The goal is to raise your team’s bar so they can keep going without me on call.',
      },
    ],
  },
  steps: [
    {
      title: 'Scope',
      text: 'We define the decision or the codebase in question, and what a good outcome actually looks like.',
    },
    {
      title: 'Review',
      text: 'I read the code, the architecture, and the history in depth. A real deep dive, not a skim.',
    },
    {
      title: 'Recommend',
      text: 'Written findings with priorities and trade-offs. The real risks, not a generic checklist.',
    },
    {
      title: 'Follow-through',
      text: 'Where it helps, I stay hands-on with PRs, pairing, and unblocking until it actually lands.',
    },
  ],
  questions: [
    {
      question: 'How is this different from a typical consultant?',
      answer:
        'Most consultants advise from the sidelines and leave. I work inside your codebase: I open PRs, review your team’s code, pair on hard bugs, and join standups when that helps. Advice is cheap when nobody has to ship it. I do both.',
    },
    {
      question: 'How do you work alongside our existing engineers?',
      answer:
        'As a peer, not an overseer. I listen first, read the code, understand the history and constraints, then propose changes collaboratively. The goal is to raise the quality bar and unblock hard problems, not to take credit or override your team.',
    },
    {
      question: 'Do you write code, or just review it?',
      answer:
        'Both. I am a hands-on senior developer. Reviewing code is core to the work, but I also ship production features, prototype AI integrations, and pair on the problems your team has been stuck on. If you only need a reviewer, that works too.',
    },
    {
      question: 'Can you help with technical due diligence?',
      answer:
        'Yes. I regularly support the technical side of investor conversations: honest codebase assessments, architecture risk reports, and AI-readiness reviews. Investors want proof the tech is solid, and I help you show it, or find out it is not before they do.',
    },
    {
      question: 'How quickly can you ramp up?',
      answer:
        'Fast. I understand most architectures in hours, not weeks. I usually spend the first couple of days in deep-dive mode, and by the end of the first week I am opening meaningful PRs.',
    },
  ],
  contact: {
    title: 'Tell me what you’re stuck on.',
    lead: 'A few lines about the decision or the codebase is enough. I read every message and reply within 24 hours, honestly, even if the answer is that you don’t need me.',
  },
};
