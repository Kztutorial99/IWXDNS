/**
 * DNS Wire Format Parser
 * Extracts domain name from a DNS query buffer and builds NXDOMAIN response
 */

/**
 * Parse domain name from DNS query buffer (starting at offset 12)
 * @param {Buffer} buf
 * @returns {string} domain name
 */
function parseDomain(buf) {
  let offset = 12; // skip 12-byte DNS header
  const parts = [];
  let safety = 0;

  while (offset < buf.length && safety++ < 128) {
    const len = buf[offset];
    if (len === 0) break;

    // Pointer compression (0xC0)
    if ((len & 0xc0) === 0xc0) {
      offset = ((len & 0x3f) << 8) | buf[offset + 1];
      continue;
    }

    parts.push(buf.slice(offset + 1, offset + 1 + len).toString('ascii'));
    offset += 1 + len;
  }

  return parts.join('.').toLowerCase();
}

/**
 * Parse QTYPE from DNS query buffer
 * @param {Buffer} buf
 * @returns {number} qtype
 */
function parseQType(buf) {
  let offset = 12;
  let safety = 0;

  while (offset < buf.length && safety++ < 128) {
    const len = buf[offset];
    if (len === 0) {
      // QTYPE is 2 bytes after the null terminator
      if (offset + 2 < buf.length) {
        return (buf[offset + 1] << 8) | buf[offset + 2];
      }
      return 1; // default A
    }
    if ((len & 0xc0) === 0xc0) {
      offset += 2;
      continue;
    }
    offset += 1 + len;
  }
  return 1;
}

const QTYPE_MAP = {
  1: 'A', 2: 'NS', 5: 'CNAME', 6: 'SOA',
  12: 'PTR', 15: 'MX', 16: 'TXT', 28: 'AAAA',
  33: 'SRV', 255: 'ANY',
};

function qtypeName(n) {
  return QTYPE_MAP[n] || `TYPE${n}`;
}

/**
 * Build a NXDOMAIN response from the original query buffer
 * @param {Buffer} query
 * @returns {Buffer}
 */
function buildNXDomain(query) {
  const response = Buffer.from(query); // copy
  // Byte 2-3: Flags
  // QR=1 (response), Opcode=0000, AA=0, TC=0, RD=1
  response[2] = 0x81;
  // RA=1, Z=0, AD=0, CD=0, RCODE=3 (NXDOMAIN)
  response[3] = 0x83;
  // Zero out answer / authority / additional counts
  response[6] = 0; response[7] = 0; // ANCOUNT
  response[8] = 0; response[9] = 0; // NSCOUNT
  response[10] = 0; response[11] = 0; // ARCOUNT
  return response.slice(0, query.length);
}

/**
 * Build a blocked A-record response pointing to 0.0.0.0
 * @param {Buffer} query
 * @returns {Buffer}
 */
function buildBlocked(query) {
  // Return NXDOMAIN — simplest and universally compatible
  return buildNXDomain(query);
}

/**
 * Read raw POST body as Buffer
 * @param {import('http').IncomingMessage} req
 * @returns {Promise<Buffer>}
 */
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

module.exports = { parseDomain, parseQType, qtypeName, buildNXDomain, buildBlocked, readBody };
