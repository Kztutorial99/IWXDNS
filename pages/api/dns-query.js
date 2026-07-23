/**
 * DoH (DNS-over-HTTPS) endpoint
 * Supports GET (?dns=<base64url>) and POST (application/dns-message)
 *
 * Compatible with Android 13+ Private DNS (DoH), AdGuard, Intra, etc.
 */

import { parseDomain, parseQType, qtypeName, buildBlocked, readBody } from '../../lib/dns-parser';
import { isBlocked, getStats } from '../../lib/blocklist';
import { log } from '../../lib/logger';

export const config = {
  api: {
    bodyParser: false, // we handle binary body manually
  },
};

const UPSTREAM_DOH = 'https://1.1.1.1/dns-query';

async function forwardToUpstream(dnsBuffer) {
  const res = await fetch(UPSTREAM_DOH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/dns-message' },
    body: dnsBuffer,
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) throw new Error(`Upstream error: ${res.status}`);
  const arrayBuf = await res.arrayBuffer();
  return Buffer.from(arrayBuf);
}

export default async function handler(req, res) {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    return res.status(204).end();
  }

  const clientIp =
    req.headers['x-forwarded-for']?.split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'unknown';

  let dnsBuffer;

  try {
    if (req.method === 'GET') {
      // GET: ?dns=<base64url-encoded DNS message>
      const { dns } = req.query;
      if (!dns) {
        return res.status(400).json({ error: 'Missing dns parameter' });
      }
      // Convert base64url to base64 then to Buffer
      const b64 = dns.replace(/-/g, '+').replace(/_/g, '/');
      dnsBuffer = Buffer.from(b64, 'base64');
    } else if (req.method === 'POST') {
      // POST: body is raw DNS message
      const ct = req.headers['content-type'] || '';
      if (!ct.includes('application/dns-message')) {
        return res.status(415).json({ error: 'Expected content-type: application/dns-message' });
      }
      dnsBuffer = await readBody(req);
    } else {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    if (!dnsBuffer || dnsBuffer.length < 12) {
      return res.status(400).json({ error: 'Invalid DNS message' });
    }

    const domain = parseDomain(dnsBuffer);
    const qtype = parseQType(dnsBuffer);
    const qtypStr = qtypeName(qtype);

    const blocked = await isBlocked(domain);

    log({ domain, type: qtypStr, blocked, clientIp });

    res.setHeader('Content-Type', 'application/dns-message');
    res.setHeader('Cache-Control', 'no-store');

    if (blocked) {
      console.log(`[BLOCKED] ${domain} (${qtypStr}) from ${clientIp}`);
      const nxResponse = buildBlocked(dnsBuffer);
      return res.status(200).send(nxResponse);
    }

    // Forward to upstream Cloudflare DoH
    const upstream = await forwardToUpstream(dnsBuffer);
    return res.status(200).send(upstream);
  } catch (err) {
    console.error('[dns-query] error:', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
