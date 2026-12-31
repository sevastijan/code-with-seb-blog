import type { ServicePage } from './types';

/** Copy of /services/development. */
export const development: ServicePage = {
  meta: {
    title: 'Development — AI-Accelerated Web Applications',
    description:
      'Production-grade web applications built with Next.js, React, and TypeScript. AI-accelerated development means MVPs in days and full apps in weeks, not months.',
    openGraph: {
      images: ['/og'],
      title: 'Development — AI-Accelerated Web Applications',
      description:
        'Production-grade web applications with AI-accelerated development. MVPs in days, full apps in weeks.',
    },
  },
  title: 'Ship the product your roadmap keeps promising.',
  lead: 'I design and build production web apps and AI features end to end, from an empty repo to live, scalable, and handed to your team. 10+ years, senior-only, no agency overhead.',
  offers: {
    title: 'Engagements',
    lead: 'Every project is different. These are the shapes most of them take.',
    items: [
      {
        title: 'MVP Development',
        text: 'Idea to a live product in a couple of weeks, not quarters. I cut scope to the core that proves the idea, ship it, and leave you something real to put in front of users.',
        facts: { 'Good for': 'Founders validating product-market fit', Timeline: '1–2 weeks' },
      },
      {
        title: 'Web Applications',
        text: 'Full-featured applications with real business logic, real-time features, and the integrations your product actually needs, built to stay maintainable as it grows.',
        facts: { 'Good for': 'Teams past the prototype stage', Timeline: '3–6 weeks' },
      },
      {
        title: 'Rescue & Refactor',
        text: 'Inherited a codebase that fights back? I stabilize the critical paths first, then untangle the rest, so you can ship again without betting the company on a full rewrite.',
        facts: { 'Good for': 'Teams stuck with rushed or legacy code', Timeline: '1–3 weeks' },
      },
      {
        title: 'API & System Design',
        text: 'Clean, documented APIs and a system architecture your team can build on for years, with schemas and tests in place from the first commit, not bolted on later.',
        facts: { 'Good for': 'Companies building platform products', Timeline: '1–2 weeks' },
      },
    ],
  },
  promises: {
    title: 'Hiring an engineer is a risk. Here is how I take it off the table.',
    items: [
      {
        title: 'Runnable progress every week',
        text: 'You click through working software every Friday, not a status report. Feedback lands while changes are still cheap.',
      },
      {
        title: 'Your code from commit one',
        text: 'Everything lives in your repository, typed and documented. No lock-in, no “it only runs on my machine.”',
      },
      {
        title: 'Fast delivery, no cleanup bill',
        text: 'A decade of shipping means speed that does not turn into next quarter’s rewrite. I cut scope, never corners.',
      },
      {
        title: 'Performance where users feel it',
        text: 'Core Web Vitals, bundle size, query times, tuned for the real experience, not a screenshot of a benchmark.',
      },
      {
        title: 'Architecture that bends',
        text: 'Requirements change. Good structure absorbs it without a rewrite, so the product keeps moving as you grow.',
      },
      {
        title: 'A clean handover, always',
        text: 'When we are done your team owns it: documented decisions, a walkthrough, and code they can extend without me.',
      },
    ],
  },
  stack: [
    {
      title: 'Frontend',
      items: [
        'React / Next.js',
        'TypeScript',
        'Tailwind CSS',
        'shadcn/ui & Radix',
        'TanStack Query',
        'Framer Motion',
      ],
    },
    {
      title: 'Backend',
      items: [
        'Node.js / Bun',
        'REST, GraphQL & tRPC',
        'Prisma / Drizzle',
        'PostgreSQL / Redis',
        'Auth & Payments',
        'Serverless & Edge',
      ],
    },
    {
      title: 'DevOps',
      items: [
        'Vercel / AWS / Cloudflare',
        'GitHub Actions CI/CD',
        'Docker / Kubernetes',
        'Terraform',
        'Sentry & OpenTelemetry',
      ],
    },
    {
      title: 'Testing & Quality',
      items: [
        'Vitest / Jest',
        'Playwright',
        'Testing Library',
        'ESLint / Prettier / Biome',
        'Type-safe contracts',
      ],
    },
    {
      title: 'AI & Data',
      items: [
        'OpenAI / Anthropic SDKs',
        'Vercel AI SDK',
        'pgvector / Pinecone',
        'Background jobs & queues',
        'Analytics & events',
      ],
    },
  ],
  steps: [
    {
      title: 'Discovery',
      text: 'Align on what you are building, who it is for, and what “done” means. I ask the hard questions early, so nothing surprises us later.',
    },
    {
      title: 'Architecture',
      text: 'Stack, project structure, CI/CD, and environments: the foundation, set up right before any feature work begins.',
    },
    {
      title: 'Build',
      text: 'Deployable increments every week. You run working software and give feedback while it is still cheap to change.',
    },
    {
      title: 'Launch',
      text: 'Production deployment, documentation, and a handover. Your team owns the codebase, not a dependency on me.',
    },
  ],
  questions: [
    {
      question: 'What technologies do you specialize in?',
      answer:
        'My core stack is React/Next.js, TypeScript, and Node.js. But I am technology-agnostic when it matters, if the project needs Vue, Python, or Go, I will build it or bring in the right person. The goal is solving your problem, not defending a stack.',
    },
    {
      question: 'Can you work with our existing team?',
      answer:
        'Yes. I integrate into existing teams, follow your git workflow, join standups, and review code. I am an extension of your engineering org for the duration of the project, not a black box.',
    },
    {
      question: 'How do you handle project management?',
      answer:
        'I keep it simple: Linear or GitHub Issues for tasks, a weekly demo, async updates. No 30-page status reports, you always know where things stand because you can run the software.',
    },
    {
      question: 'What about maintenance after launch?',
      answer:
        'I offer retainer arrangements for ongoing work and support, but the goal is always something your team can own independently. Clean code, documented decisions, and a proper handover.',
    },
    {
      question: 'Do you do design work too?',
      answer:
        'I can build polished interfaces from wireframes or an existing design system. For ground-up brand design I partner with designers I trust. Either way, you get a product that looks and feels considered.',
    },
  ],
  contact: {
    title: 'Tell me what you’re building.',
    lead: 'A few lines about the product and where it’s stuck is enough. I read every message and reply within 24 hours, honestly, even if the answer is that I’m not the right fit.',
  },
};
