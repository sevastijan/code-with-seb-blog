import type { ServicePage } from './types';

/** Copy of /services/ai. */
export const ai: ServicePage = {
  meta: {
    title: 'AI Engineering — Agents, Automation & LLM Integration',
    description:
      'Practical AI that ships to production: custom agents, workflow automation, LLM integration, and retrieval on your own data. Proof of concept in days, production in weeks.',
    openGraph: {
      images: ['/og'],
      title: 'AI Engineering — Agents, Automation & LLM Integration',
      description:
        'Practical AI that ships to production, not demos. Proof of concept in days, production in weeks.',
    },
  },
  title: 'Ship AI that earns its keep.',
  lead: 'I find where AI actually pays off in your business, prove it on your real data, and ship it to production. No hype, no demo-ware. 10+ years of engineering behind every call.',
  offers: {
    title: 'Outcomes',
    lead: 'I sell results, not model names. These are the shapes most AI projects take.',
    items: [
      {
        title: 'Automate a manual process',
        text: 'Turn a repetitive, human-in-the-loop task into an AI workflow that runs on its own: document processing, triage, reporting, data entry.',
        facts: { 'Good for': 'Teams drowning in repetitive work', Timeline: '1–3 weeks' },
      },
      {
        title: 'Put AI inside your product',
        text: 'Ship an LLM feature your users actually reach for: assistants, search, generation, classification. Wired into your stack, not a standalone demo.',
        facts: { 'Good for': 'Product teams adding AI', Timeline: '2–5 weeks' },
      },
      {
        title: 'Make sense of your data',
        text: 'Retrieval and extraction over your own documents and systems. Semantic search, RAG, and enrichment that turn messy data into answers.',
        facts: { 'Good for': 'Companies sitting on unstructured data', Timeline: '2–4 weeks' },
      },
      {
        title: 'Rescue a stalled AI project',
        text: 'A prototype that impressed in the demo but fell apart in production. I stabilise accuracy, cost, and reliability so it can actually ship.',
        facts: { 'Good for': 'Teams stuck with a POC that broke', Timeline: '1–2 weeks' },
      },
    ],
  },
  promises: {
    title: 'AI is easy to demo and hard to trust. Here is how I earn it.',
    items: [
      {
        title: 'Problem first, not the model',
        text: 'I start from your business problem. If AI is not the right tool, I say so before you spend a cent on it.',
      },
      {
        title: 'Proof before you commit',
        text: 'A working proof of concept on your real data comes first. If the numbers do not hold up, we stop there.',
      },
      {
        title: 'Your data stays yours',
        text: 'Private deployments on your infrastructure, GDPR-ready. Your data never trains someone else’s model.',
      },
      {
        title: 'Production-grade, not a notebook',
        text: 'Evals, error handling, monitoring, and cost controls. Built to run unattended, not to demo once and break.',
      },
      {
        title: 'Costs you can predict',
        text: 'Model choice, caching, and routing tuned so the bill does not surprise you when usage grows.',
      },
      {
        title: 'A clean handover, always',
        text: 'Documented prompts, evals, and infrastructure your team can own and extend without me on call.',
      },
    ],
  },
  stack: [
    {
      title: 'Models & SDKs',
      items: ['OpenAI / Anthropic', 'Open models', 'Vercel AI SDK', 'Structured output'],
    },
    {
      title: 'Agents & Orchestration',
      items: [
        'Tool & function calling',
        'Multi-step agents',
        'Inngest / queues',
        'Workflow engines',
      ],
    },
    {
      title: 'Retrieval & Data',
      items: [
        'pgvector / Pinecone',
        'Embeddings & chunking',
        'Document extraction',
        'Entity linking',
      ],
    },
    {
      title: 'Evaluation & Safety',
      items: ['Eval suites', 'Guardrails', 'Langfuse / tracing', 'Prompt versioning'],
    },
    {
      title: 'Infra & Delivery',
      items: ['Serverless & Edge', 'Private deployments', 'Monitoring & cost caps', 'CI/CD'],
    },
  ],
  steps: [
    {
      title: 'Assess',
      text: 'Map your workflows, find where AI actually pays off, and score each opportunity by impact and feasibility. You get a roadmap, not a pitch.',
    },
    {
      title: 'Prototype',
      text: 'Build a working proof of concept on your real data. We prove the value before committing to a full build.',
    },
    {
      title: 'Build',
      text: 'Turn the validated concept into production software: evals, monitoring, security, and cost controls from day one.',
    },
    {
      title: 'Launch',
      text: 'Deploy with feedback loops, then tune accuracy, speed, and coverage against real usage. Your team owns it.',
    },
  ],
  questions: [
    {
      question: 'Do I need a large dataset to get started?',
      answer:
        'No. Many AI solutions work with your existing data, documents, and systems. For LLM-based work we can start with zero training data and iterate. The key is a clear problem to solve, not a massive dataset.',
    },
    {
      question: 'How do you handle data privacy and security?',
      answer:
        'Data security is non-negotiable. I work with private deployments and on-premise models when needed, and keep processing within GDPR and SOC 2 expectations. Your data never leaves your infrastructure unless you decide it should.',
    },
    {
      question: 'What is the typical ROI timeline?',
      answer:
        'Most clients see measurable value within a few weeks of deployment. The proof-of-concept phase is designed to validate that value before you commit to a full build. If the numbers do not work, we stop.',
    },
    {
      question: 'Can you integrate with our existing stack?',
      answer:
        'Yes. I build AI that plugs into what you already run, whether that is Salesforce, Slack, custom APIs, or legacy systems. The goal is augmentation, not a rip-and-replace.',
    },
    {
      question: 'What if AI is not the right solution?',
      answer:
        'I will tell you. Not every problem needs AI. Sometimes a well-designed automation, a better query, or a process change is the right answer. I am here to solve the problem, not to sell you a model.',
    },
  ],
  contact: {
    title: 'Tell me what you want AI to do.',
    lead: 'A few lines about the process or product and where it’s stuck is enough. I read every message and reply within 24 hours, honestly, even if the answer is that AI isn’t the right fit.',
  },
};
