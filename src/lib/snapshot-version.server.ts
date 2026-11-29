import { createHash } from 'node:crypto';

// Never reuse a client's revision across viewers. Media leases are renewed well
// before their one-hour expiry, even when the stored configuration is unchanged.
export function snapshotVersion(config: unknown, viewer: unknown, now = Date.now()) {
  return createHash('sha256').update(JSON.stringify([config, viewer, Math.floor(now / 1_800_000)])).digest('hex');
}
