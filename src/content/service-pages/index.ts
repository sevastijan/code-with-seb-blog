import { ai } from './ai';
import { consulting } from './consulting';
import { development } from './development';
import type { ServicePage } from './types';

/** Pages of the services by their address. */
export const servicePages: Record<string, ServicePage> = { development, ai, consulting };
