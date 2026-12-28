import Fastify from 'fastify';
import { z } from 'zod';

const env = z.object({ PORT: z.coerce.number().default(3000) }).parse(process.env);
const app = Fastify();

app.get('/health', async () => ({ status: 'ok' }));
app.get('/', async () => ({ service: 'orders' }));

await app.listen({ port: env.PORT, host: '0.0.0.0' });
console.log(`ready after ${Math.round(process.uptime() * 1000)} ms`);

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, async () => {
    await app.close();
    console.log('closed');
  });
}
