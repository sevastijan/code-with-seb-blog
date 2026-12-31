/** The three services, shown on the home page and on /services. */
export const services = [
  {
    slug: 'development',
    name: 'Software Engineering',
    tagline: 'Software that gets out of the way.',
    description:
      'Full-stack products built with Next.js, React, and TypeScript, with the API design and cloud architecture underneath to hold up under real traffic long after launch day.',
    goodFit: [
      'You need an MVP that can grow into the real product',
      'Your current app slows down or buckles under load',
      'You want senior hands without hiring a full team',
    ],
    deliverables: [
      'Typed, reviewed code that lives in your repository',
      'A CI/CD pipeline and deployment ready to run',
      'Weekly releases you can actually click through',
    ],
  },
  {
    slug: 'ai',
    name: 'AI Engineering',
    tagline: 'Agents and automations that hold up in production.',
    description:
      'Custom agents, LLM integration, and workflow automation, built into your stack and measured against real outcomes rather than benchmarks on a slide.',
    goodFit: [
      'A repetitive process is quietly eating hours every week',
      'You want an LLM feature in the product, not another proof of concept',
      'You shipped an AI tool and it broke the moment real users arrived',
    ],
    deliverables: [
      'A working integration running inside your own stack',
      'Evaluations and tests that keep model behavior honest',
      'Documentation your team can maintain after I hand it over',
    ],
  },
  {
    slug: 'consulting',
    name: 'Technical Consulting',
    tagline: 'The hard technical calls, made with you.',
    description:
      'Architecture and code review, including AI-generated codebases, plus technology strategy from someone who still ships production code every week.',
    goodFit: [
      'You are facing an architecture decision you would rather not make blind',
      'A codebase needs expert eyes before you invest further in it',
      'You want a second opinion on a vendor or a stack choice',
    ],
    deliverables: [
      'Written recommendations with priorities you can act on',
      'The real risks and trade-offs, not generic advice',
      'A decision you can defend to your team and your board',
    ],
  },
];

/** The way a project goes. */
export const steps = [
  {
    title: 'Scope',
    text: 'Define the problem, the constraints, and what “done” means before any code gets written.',
  },
  {
    title: 'Build',
    text: 'Release working software every week, so progress is something you can run, not a status report.',
  },
  {
    title: 'Ship',
    text: 'Deploy, monitor, and hand over a codebase your team can keep running without me.',
  },
];
