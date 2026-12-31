/** A technology that has its own list of articles. */
export interface Technology {
  /** Name as the site writes it, the same as in the lists of tools. */
  name: string;
  /** Last part of its address, /blog/tech/<slug>. */
  slug: string;
  /** Tags of the posts that belong to it. */
  tags: string[];
}

/** Technologies that the blog writes about. A tool without articles does not belong here. */
export const technologies: Technology[] = [
  { name: 'Claude Code', slug: 'claude-code', tags: ['claude-code'] },
  { name: 'Cursor', slug: 'cursor', tags: ['cursor'] },
  {
    name: 'OpenAI and Anthropic APIs',
    slug: 'openai-anthropic-api',
    tags: ['openai', 'openai-api', 'anthropic', 'claude-api'],
  },
  { name: 'OpenRouter', slug: 'openrouter', tags: ['openrouter'] },
  { name: 'MCP', slug: 'mcp', tags: ['mcp'] },
  { name: 'Tool calling', slug: 'tool-calling', tags: ['tool-calling'] },
  {
    name: 'Structured outputs',
    slug: 'structured-outputs',
    tags: ['structured-output', 'json-schema'],
  },
  { name: 'LangChain', slug: 'langchain', tags: ['langchain'] },
  { name: 'LangGraph', slug: 'langgraph', tags: ['langgraph'] },
  { name: 'Vercel AI SDK', slug: 'vercel-ai-sdk', tags: ['vercel-ai-sdk', 'ai-sdk'] },
  { name: 'RAG', slug: 'rag', tags: ['rag'] },
  { name: 'Embeddings', slug: 'embeddings', tags: ['embeddings'] },
  { name: 'pgvector', slug: 'pgvector', tags: ['pgvector'] },
  { name: 'HNSW', slug: 'hnsw', tags: ['hnsw'] },
  { name: 'Reranking', slug: 'reranking', tags: ['reranking'] },
  { name: 'OpenTelemetry', slug: 'opentelemetry', tags: ['opentelemetry'] },
  { name: 'Evals', slug: 'evals', tags: ['evaluation', 'evals'] },
  { name: 'LLM as a judge', slug: 'llm-as-a-judge', tags: ['llm-as-a-judge'] },
  { name: 'Prompt injection defense', slug: 'prompt-injection', tags: ['prompt-injection'] },
  { name: 'TypeScript', slug: 'typescript', tags: ['typescript'] },
  { name: 'JavaScript', slug: 'javascript', tags: ['javascript'] },
  { name: 'Python', slug: 'python', tags: ['python'] },
  { name: 'Java', slug: 'java', tags: ['java'] },
  { name: 'React', slug: 'react', tags: ['react'] },
  { name: 'Next.js', slug: 'nextjs', tags: ['nextjs', 'next.js'] },
  { name: 'Tailwind CSS', slug: 'tailwind-css', tags: ['tailwind', 'tailwindcss'] },
  { name: 'Vitest', slug: 'vitest', tags: ['vitest'] },
  { name: 'Playwright', slug: 'playwright', tags: ['playwright'] },
  { name: 'Node.js', slug: 'nodejs', tags: ['nodejs'] },
  { name: 'Express', slug: 'express', tags: ['express'] },
  { name: 'REST', slug: 'rest-api', tags: ['rest-api'] },
  { name: 'GraphQL', slug: 'graphql', tags: ['graphql'] },
  { name: 'Server-sent events', slug: 'server-sent-events', tags: ['sse'] },
  { name: 'OAuth', slug: 'oauth', tags: ['oauth'] },
  { name: 'Zod', slug: 'zod', tags: ['zod'] },
  { name: 'PostgreSQL', slug: 'postgresql', tags: ['postgresql', 'postgres'] },
  { name: 'Redis', slug: 'redis', tags: ['redis'] },
  { name: 'BullMQ', slug: 'bullmq', tags: ['bullmq'] },
  { name: 'AWS', slug: 'aws', tags: ['aws', 'amazon bedrock'] },
  { name: 'Vercel', slug: 'vercel', tags: ['vercel'] },
  { name: 'Docker', slug: 'docker', tags: ['docker'] },
  { name: 'Docker Compose', slug: 'docker-compose', tags: ['docker-compose'] },
  { name: 'Kubernetes', slug: 'kubernetes', tags: ['kubernetes'] },
  { name: 'GitHub Actions', slug: 'github-actions', tags: ['github-actions'] },
];
