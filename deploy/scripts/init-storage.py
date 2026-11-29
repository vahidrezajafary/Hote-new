import subprocess

script = r"""
const headers = {
  apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
  'Content-Type': 'application/json',
};
const base = 'http://gateway:8080/storage/v1/bucket';
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let lastError = 'Storage did not answer';

for (let attempt = 1; attempt <= 60; attempt += 1) {
  try {
    let response = await fetch(`${base}/hotel-menu-images`, { headers });
    const missing = response.status === 404 || (!response.ok &&
      (await response.clone().json().catch(() => ({}))).code === 'NoSuchBucket');
    if (missing) {
      response = await fetch(base, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          id: 'hotel-menu-images',
          name: 'hotel-menu-images',
          public: false,
          file_size_limit: 5242880,
          allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp'],
        }),
      });
      if (response.ok) response = await fetch(`${base}/hotel-menu-images`, { headers });
    }
    if (response.ok) {
      const bucket = await response.json();
      if (bucket.public !== false) throw new Error('Private bucket expected');
      console.log('Private image bucket verified.');
      process.exit(0);
    }
    const detail = (await response.text()).slice(0, 500);
    lastError = `Storage returned HTTP ${response.status}: ${detail}`;
  } catch (error) {
    lastError = error instanceof Error ? error.message : String(error);
    if (lastError === 'Private bucket expected') break;
  }
  if (attempt === 1 || attempt % 10 === 0) {
    console.log(`Waiting for private photo storage (${attempt}/60): ${lastError}`);
  }
  if (attempt < 60) await pause(2000);
}
throw new Error(`Storage initialization failed: ${lastError}`);
"""
subprocess.run(
    ['docker', 'compose', 'exec', '-T', 'app', 'node', '--input-type=module', '-e', script],
    check=True,
)
