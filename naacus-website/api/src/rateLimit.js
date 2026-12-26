'use strict';

// A small per-address limit on new orders, kept in memory by each running instance.
// It slows down scripted abuse; it is not a substitute for Stripe's own fraud checks.

function createRateLimiter({ limit, windowMs, now = () => Date.now() }) {
  const hits = new Map();
  return {
    allow(key) {
      const t = now();
      const recent = (hits.get(key) || []).filter((at) => t - at < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(t);
      hits.set(key, recent);
      if (hits.size > 5000) {
        for (const [k, list] of hits) {
          if (!list.some((at) => t - at < windowMs)) hits.delete(k);
        }
      }
      return true;
    },
  };
}

module.exports = { createRateLimiter };
