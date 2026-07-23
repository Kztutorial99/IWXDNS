import { getRecent, getTopBlocked, getTopQueried, getStats as getLogStats } from '../../lib/logger';
import { getStats as getBlocklistStats } from '../../lib/blocklist';

export default function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();

  res.setHeader('Cache-Control', 'no-store');
  res.json({
    log: getLogStats(),
    blocklist: getBlocklistStats(),
    recent: getRecent(50),
    topBlocked: getTopBlocked(10),
    topQueried: getTopQueried(10),
  });
}
