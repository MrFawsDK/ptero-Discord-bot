'use strict';

const WINDOW_MS  = 60_000;
const MAX_HITS   = 5;

const buckets = new Map();

function checkRateLimit(userId) {
  const now = Date.now();
  let bucket = buckets.get(userId);

  if (!bucket || now - bucket.windowStart >= WINDOW_MS) {
    bucket = { count: 0, windowStart: now };
  }

  bucket.count++;
  buckets.set(userId, bucket);

  return bucket.count > MAX_HITS;
}

function resetUser(userId) {
  buckets.delete(userId);
}

module.exports = { checkRateLimit, resetUser };
