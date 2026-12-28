import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { buildServer } from './server.ts';

const customer = process.env.SHOP_CUSTOMER;
if (!customer) throw new Error('Set SHOP_CUSTOMER');

serveStdio(() => buildServer(customer), { onerror: (error) => console.error('orders server:', error.message) });
console.error('orders server is ready');
