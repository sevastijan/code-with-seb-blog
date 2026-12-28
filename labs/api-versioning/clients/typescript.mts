import { readFileSync } from 'node:fs';
import createClient from 'openapi-fetch';
import { z } from 'zod';
import { client as heyClient } from '../generated/hey/client.gen';
import { getOrder } from '../generated/hey/sdk.gen';
import type { paths } from '../generated/schema';

interface Seen { number?: unknown; status?: unknown; total?: unknown; createdAt?: unknown; note?: unknown; customer?: { name?: unknown } }

/** A hand-written schema that refuses anything it does not know. */
const Strict = z.strictObject({
  id: z.string(), number: z.int(), status: z.enum(['pending', 'paid', 'shipped']), total: z.int(),
  createdAt: z.iso.datetime(), note: z.string().optional(), customer: z.strictObject({ name: z.string() }),
});

const clients: Record<string, (base: string) => Promise<Seen>> = {
  'TypeScript, openapi-fetch': async (baseUrl) => {
    const { data } = await createClient<paths>({ baseUrl }).GET('/orders/{id}', { params: { path: { id: 'ord_1' } } });
    return data!;
  },
  'TypeScript, hey-api with zod': async (baseUrl) => {
    heyClient.setConfig({ baseUrl });
    const { data } = await getOrder({ path: { id: 'ord_1' }, throwOnError: true });
    return data as Seen;
  },
  'TypeScript, strict zod': async (baseUrl) => Strict.parse(await (await fetch(`${baseUrl}/orders/ord_1`)).json()),
};

for (const [name, load] of Object.entries(clients)) {
  for (const id of readFileSync('specs/cases.txt', 'utf8').split('\n')) {
    try {
      const o = await load(`http://127.0.0.1:4010/${id}`);
      const seen = [o.number, o.status, o.total, o.createdAt, o.note, o.customer?.name];
      console.log([name, id, 'read', seen.map(String).join(' | ')].join('\t'));
    } catch (error) {
      console.log([name, id, 'ERROR', String((error as Error).message ?? JSON.stringify(error)).replace(/\s+/g, ' ').slice(0, 160)].join('\t'));
    }
  }
}
