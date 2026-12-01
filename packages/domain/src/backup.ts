/**
 * The nightly off-site copy runs outside Hop (deploy/hop-offsite-backup.sh). Hop only reads the
 * status file each run leaves, through the OFFSITE_STATUS_FILE setting.
 */
export type OffsiteBackupStatus =
  /** OFFSITE_STATUS_FILE is unset: there's no off-site copy to report on. */
  | { configured: false }
  | (OffsiteBackupRun | OffsiteBackupProblem) & {
      configured: true;
      /** When this Hop process started. A server that was off catches up on missed runs soon after it starts. */
      serverUpSince: string;
    };

/** The last run, as the backup script recorded it. */
export interface OffsiteBackupRun {
  ok: boolean;
  finishedAt: string;
  /** Kept from earlier runs when this one failed; null until a run succeeds. */
  lastSuccessAt: string | null;
  /** One line from restic, without the repository's address or any key. Null after a success. */
  error: string | null;
}

/** Hop can't tell how the last run went. */
export interface OffsiteBackupProblem {
  ok: null;
  problem: string;
}
