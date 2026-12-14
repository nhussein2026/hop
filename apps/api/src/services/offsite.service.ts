import { readFileSync } from 'node:fs';

import type { OffsiteBackupStatus } from '@hop/domain';
import { z } from 'zod';

import { resolveOffsiteStatusFile } from '../config.js';

/** What deploy/hop-offsite-backup.sh writes. Anything else counts as unreadable. */
const statusFileSchema = z.object({
  ok: z.boolean(),
  finishedAt: z.string().datetime(),
  lastSuccessAt: z.string().datetime().nullable(),
  error: z.string().optional(),
});

const unreadable = 'Can’t read the status file';

type StatusOptions = {
  /** When this Hop process started. */
  serverUpSince: string;
  statusFile?: string | null;
};

export const offsiteService = {
  /** The last off-site run, read fresh on every request: the backup runs outside Hop and may finish at any time. */
  status({ serverUpSince, statusFile = resolveOffsiteStatusFile() }: StatusOptions): OffsiteBackupStatus {
    if (!statusFile) return { configured: false };

    let text: string;
    try {
      text = readFileSync(statusFile, 'utf8');
    } catch (error) {
      const missing = (error as NodeJS.ErrnoException).code === 'ENOENT';
      return { configured: true, serverUpSince, ok: null, problem: missing ? 'No off-site run recorded yet' : unreadable };
    }

    let parsed: ReturnType<typeof statusFileSchema.safeParse>;
    try {
      parsed = statusFileSchema.safeParse(JSON.parse(text));
    } catch {
      return { configured: true, serverUpSince, ok: null, problem: unreadable };
    }
    if (!parsed.success) return { configured: true, serverUpSince, ok: null, problem: unreadable };

    const { ok, finishedAt, lastSuccessAt, error } = parsed.data;
    return { configured: true, serverUpSince, ok, finishedAt, lastSuccessAt, error: ok ? null : error ?? null };
  },
};
