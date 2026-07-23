import fs from 'fs';
import path from 'path';
import { reloadCustom } from '../../lib/blocklist';

const BLOCK_FILE = path.join(process.cwd(), 'data', 'custom-block.txt');
const ALLOW_FILE = path.join(process.cwd(), 'data', 'custom-allow.txt');

function readList(file) {
  try {
    return fs.readFileSync(file, 'utf-8')
      .split('\n')
      .map(l => l.split('#')[0].trim().toLowerCase())
      .filter(Boolean);
  } catch { return []; }
}

function writeList(file, domains) {
  fs.writeFileSync(file, domains.join('\n') + '\n', 'utf-8');
}

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    return res.json({
      blocked: readList(BLOCK_FILE),
      allowed: readList(ALLOW_FILE),
    });
  }

  if (req.method === 'POST') {
    const { action, list, domain } = req.body || {};
    if (!action || !list || !domain) {
      return res.status(400).json({ error: 'Missing action/list/domain' });
    }

    const file = list === 'block' ? BLOCK_FILE : ALLOW_FILE;
    const domains = new Set(readList(file));

    if (action === 'add') {
      domains.add(domain.toLowerCase().trim());
    } else if (action === 'remove') {
      domains.delete(domain.toLowerCase().trim());
    } else {
      return res.status(400).json({ error: 'Invalid action' });
    }

    writeList(file, [...domains].sort());
    reloadCustom();

    return res.json({ ok: true, count: domains.size });
  }

  return res.status(405).end();
}
