/**
 * Blocklist manager
 * Fetches, parses, and caches multiple blocklist sources
 */

const fs = require('fs');
const path = require('path');

const SOURCES = {
  ads: 'https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts',
  malware: 'https://raw.githubusercontent.com/Ultimate-Hosts-Blacklist/Ultimate.Hosts.Blacklist/master/hosts/hosts0',
  adult: 'https://raw.githubusercontent.com/StevenBlack/hosts/master/alternates/porn-only/hosts',
};

const TTL_MS = 60 * 60 * 1000; // 1 hour cache

let state = {
  blocked: new Set(),
  allowed: new Set(),
  customBlocked: new Set(),
  customAllowed: new Set(),
  stats: { ads: 0, malware: 0, adult: 0, custom: 0 },
  loading: false,
  loadedAt: null,
};

/**
 * Parse a hosts-format file into a Set of domains
 */
function parseHosts(text) {
  const domains = new Set();
  for (const raw of text.split('\n')) {
    const line = raw.split('#')[0].trim();
    if (!line) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 2) continue;
    const ip = parts[0];
    if (ip !== '0.0.0.0' && ip !== '127.0.0.1') continue;
    const domain = parts[1].toLowerCase();
    if (!domain || domain === 'localhost' || domain === '0.0.0.0' || domain === '::1') continue;
    domains.add(domain);
  }
  return domains;
}

/**
 * Load custom block/allow lists from /data files
 */
function loadCustomLists() {
  const blockPath = path.join(process.cwd(), 'data', 'custom-block.txt');
  const allowPath = path.join(process.cwd(), 'data', 'custom-allow.txt');

  const readList = (filePath) => {
    try {
      const text = fs.readFileSync(filePath, 'utf-8');
      const domains = new Set();
      for (const line of text.split('\n')) {
        const d = line.split('#')[0].trim().toLowerCase();
        if (d) domains.add(d);
      }
      return domains;
    } catch {
      return new Set();
    }
  };

  state.customBlocked = readList(blockPath);
  state.customAllowed = readList(allowPath);
  state.stats.custom = state.customBlocked.size;
}

/**
 * Fetch and merge all remote blocklists
 */
async function fetchAll() {
  if (state.loading) return;
  state.loading = true;

  try {
    loadCustomLists();

    const results = await Promise.allSettled(
      Object.entries(SOURCES).map(async ([key, url]) => {
        const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        const domains = parseHosts(text);
        state.stats[key] = domains.size;
        return domains;
      })
    );

    const merged = new Set([...state.customBlocked]);
    results.forEach((r) => {
      if (r.status === 'fulfilled') {
        for (const d of r.value) merged.add(d);
      }
    });

    state.blocked = merged;
    state.loadedAt = Date.now();
    console.log(`[blocklist] Loaded ${merged.size} blocked domains`);
  } catch (err) {
    console.error('[blocklist] fetch error:', err.message);
  } finally {
    state.loading = false;
  }
}

/**
 * Ensure blocklists are loaded (lazy + TTL refresh)
 */
async function ensureLoaded() {
  const stale = !state.loadedAt || Date.now() - state.loadedAt > TTL_MS;
  if (stale && !state.loading) {
    await fetchAll();
  }
}

/**
 * Check if a domain should be blocked
 * Checks exact match + parent domains
 */
async function isBlocked(domain) {
  await ensureLoaded();

  const d = domain.toLowerCase().replace(/\.$/, '');

  // Whitelist takes priority
  if (state.customAllowed.has(d)) return false;

  // Check exact + parent domains
  const parts = d.split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    const sub = parts.slice(i).join('.');
    if (state.blocked.has(sub) || state.customBlocked.has(sub)) return true;
  }

  return false;
}

function getStats() {
  return {
    ...state.stats,
    total: state.blocked.size,
    loadedAt: state.loadedAt,
    loading: state.loading,
    customBlocked: state.customBlocked.size,
    customAllowed: state.customAllowed.size,
  };
}

function reloadCustom() {
  loadCustomLists();
  // merge custom into blocked set
  for (const d of state.customBlocked) state.blocked.add(d);
}

module.exports = { isBlocked, getStats, fetchAll, reloadCustom };
