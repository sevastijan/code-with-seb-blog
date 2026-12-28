import { createHash } from 'node:crypto';

export const cacheKey = ({ companyId, groups, rightsVersion, question }) =>
  createHash('sha256')
    .update(JSON.stringify([companyId, rightsVersion, [...new Set(groups)].sort(), question.trim()]))
    .digest('hex');
