import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.env.HOTEL_STORAGE_IMPORT_PATH || '/import/storage';
const base = `${process.env.HOTEL_STORAGE_URL || 'http://gateway:8080'}/storage/v1/object/hotel-menu-images`;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!key) throw new Error('Storage service configuration missing');
const files = [];
async function collect(directory, prefix = '') {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) await collect(path.join(directory, entry.name), `${prefix}${entry.name}/`);
    else if (entry.isFile()) files.push({ path: path.join(directory, entry.name), key: `${prefix}${entry.name}` });
  }
}
await collect(root);
for (const file of files) {
  const body = new FormData();
  body.set('file', new Blob([await readFile(file.path)], { type: 'image/webp' }), path.basename(file.path));
  const response = await fetch(`${base}/${file.key.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'x-upsert': 'true' },
    body,
  });
  if (!response.ok) throw new Error(`Photo upload failed with status ${response.status}`);
}
console.log(`${files.length} private menu photos uploaded.`);
