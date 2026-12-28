/** The same orders API in Express 5 with Zod. */
import { setTimeout as sleep } from 'node:timers/promises';
import express from 'express';
import { z } from 'zod';

const newOrder = z.object({ book_id: z.number().int(), quantity: z.number().int().min(1).max(10) });
const app = express();
app.use(express.json());

app.post('/orders', (request, response) => {
  const order = newOrder.safeParse(request.body);
  if (!order.success) return response.status(422).json(order.error.issues);
  response.status(201).json({ id: 1, ...order.data, supplier_price: 4.2 });
});
app.get('/wait/await', async (_request, response) => { await sleep(100); response.json({ ok: true }); });
app.get('/health', (_request, response) => response.json({ ok: true }));
app.listen(Number(process.env.PORT ?? 8001));
