import { writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
const buildId = new Date().toISOString() + '-' + randomUUID().slice(0, 8);
writeFileSync('public/admin-version.json', JSON.stringify({ buildId }) + '\n');
