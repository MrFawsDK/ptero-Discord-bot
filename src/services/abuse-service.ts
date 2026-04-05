interface RateBucket {
  count: number;
  windowStart: number;
}

function readInteger(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) {
    return fallback;
  }

  const value = Number.parseInt(raw, 10);
  return Number.isInteger(value) ? value : fallback;
}

export class AbuseService {
  private readonly buckets = new Map<string, RateBucket>();

  hitPowerAction(userId: string, now = Date.now()): boolean {
    const powerActionWindowMs = readInteger('POWER_ACTION_WINDOW_MS', 60_000);
    const maxPowerActions = readInteger('POWER_ACTION_MAX_HITS', 5);
    const existing = this.buckets.get(userId);
    const bucket =
      !existing || now - existing.windowStart >= powerActionWindowMs
        ? { count: 0, windowStart: now }
        : existing;

    bucket.count += 1;
    this.buckets.set(userId, bucket);

    return bucket.count > maxPowerActions;
  }

  resetUser(userId: string): void {
    this.buckets.delete(userId);
  }

  getInactiveCutoff(now = Date.now()): number {
    const inactivityMs = readInteger('INACTIVITY_DAYS', 30) * 24 * 60 * 60 * 1000;
    return Math.floor((now - inactivityMs) / 1000);
  }
}

export const abuseService = new AbuseService();
