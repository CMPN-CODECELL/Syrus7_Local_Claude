import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export function getApprover2(log) {
  const E = process.env;
  try {
    const certPath = path.join(E.WALLET_DIR, `${E.ORG}-approver`, 'cert.pem');
    if (fs.existsSync(certPath)) {
      const raw = fs.readFileSync(certPath, 'utf8');
      const b64 = raw
        .replace(/-----BEGIN [^-]+-----/g, '')
        .replace(/-----END [^-]+-----/g, '')
        .replace(/\s+/g, '');
      const der = Buffer.from(b64, 'base64');
      return crypto.createHash('sha256').update(der).digest('hex');
    }
  } catch (err) {
    if (log) log.warn({ err: err.message }, 'error reading approver certificate, falling back to literal');
  }
  if (log) log.warn('approver certificate missing; using literal approver-2');
  return 'approver-2';
}
