import type { Note, ToolGroup } from './service-pages/types';

/** What a client can expect in every project. */
export const principles: Note[] = [
  {
    title: 'Ownership',
    text: 'When I take on a project, it becomes my problem to solve. No excuses, no finger-pointing, just results.',
  },
  {
    title: 'Speed',
    text: 'Fast does not mean sloppy. I move quickly by making smart decisions upfront and iterating with purpose.',
  },
  {
    title: 'Quality',
    text: 'I do not ship anything I would not be proud to put my name on. Every line of code and every pixel matters.',
  },
  {
    title: 'Clarity',
    text: 'Complex problems deserve simple explanations. I communicate with precision and cut through the noise.',
  },
];

/** Tools by kind. */
export const tools: ToolGroup[] = [
  {
    title: 'AI and agents',
    items: [
      'Claude Code',
      'Cursor',
      'OpenAI and Anthropic APIs',
      'OpenRouter',
      'MCP',
      'Tool calling',
      'Structured outputs',
      'LangChain',
      'LangGraph',
      'Vercel AI SDK',
      'OpenCV',
    ],
  },
  {
    title: 'Search and RAG',
    items: ['RAG', 'Embeddings', 'pgvector', 'HNSW', 'Reranking', 'Pinecone', 'Weaviate'],
  },
  {
    title: 'AI quality and safety',
    items: [
      'OpenTelemetry',
      'Arize Phoenix',
      'Evals',
      'LLM as a judge',
      'Prompt injection defense',
    ],
  },
  { title: 'Languages', items: ['TypeScript', 'JavaScript', 'Python', 'Java', 'PHP', 'Dart'] },
  {
    title: 'Frontend',
    items: ['React', 'Next.js', 'React Native', 'Tailwind CSS', 'Redux', 'Vitest', 'Playwright'],
  },
  {
    title: 'Backend and data',
    items: [
      'Node.js',
      'Express',
      'Spring Boot',
      'REST',
      'GraphQL',
      'Server-sent events',
      'OAuth',
      'Zod',
      'Stripe',
      'PostgreSQL',
      'MySQL',
      'MongoDB',
      'Redis',
      'BullMQ',
      'RabbitMQ',
      'Firebase',
    ],
  },
  {
    title: 'Infrastructure',
    items: ['AWS', 'Vercel', 'Docker', 'Docker Compose', 'Kubernetes', 'GitHub Actions'],
  },
];
