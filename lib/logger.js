/**
 * In-memory query logger (ring buffer, last 500 entries)
 * Persists per serverless instance lifetime
 */

const MAX_ENTRIES = 500;

const store = {
  queries: [],
  counters: {
    total: 0,
    blocked: 0,
    allowed: 0,
  },
  blockedByCategory: {
    ads: 0,
    malware: 0,
    adult: 0,
    custom: 0,
  },
  topBlocked: {}, // domain -> count
  topQueried: {}, // domain -> count
  startedAt: Date.now(),
};

/**
 * Log a DNS query
 * @param {object} entry
 * @param {string} entry.domain
 * @param {string} entry.type    QTYPE name
 * @param {boolean} entry.blocked
 * @param {string} [entry.category]  'ads'|'malware'|'adult'|'custom'
 * @param {string} [entry.clientIp]
 */
function log(entry) {
  const record = {
    domain: entry.domain,
    type: entry.type || 'A',
    blocked: !!entry.blocked,
    category: entry.category || null,
    clientIp: entry.clientIp || null,
    ts: Date.now(),
  };

  // Ring buffer
  if (store.queries.length >= MAX_ENTRIES) {
    store.queries.shift();
  }
  store.queries.push(record);

  // Counters
  store.counters.total++;
  if (record.blocked) {
    store.counters.blocked++;
    if (record.category) {
      store.blockedByCategory[record.category] =
        (store.blockedByCategory[record.category] || 0) + 1;
    }
    store.topBlocked[record.domain] = (store.topBlocked[record.domain] || 0) + 1;
  } else {
    store.counters.allowed++;
  }

  store.topQueried[record.domain] = (store.topQueried[record.domain] || 0) + 1;
}

/**
 * Get recent queries (newest first)
 */
function getRecent(limit = 100) {
  return store.queries.slice(-limit).reverse();
}

/**
 * Get top N blocked domains
 */
function getTopBlocked(n = 10) {
  return Object.entries(store.topBlocked)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([domain, count]) => ({ domain, count }));
}

/**
 * Get top N queried domains
 */
function getTopQueried(n = 10) {
  return Object.entries(store.topQueried)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([domain, count]) => ({ domain, count }));
}

function getStats() {
  return {
    counters: { ...store.counters },
    blockedByCategory: { ...store.blockedByCategory },
    startedAt: store.startedAt,
    uptime: Math.floor((Date.now() - store.startedAt) / 1000),
  };
}

module.exports = { log, getRecent, getTopBlocked, getTopQueried, getStats };
