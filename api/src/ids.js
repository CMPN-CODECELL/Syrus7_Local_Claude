import { ulid } from 'ulid';
import crypto from 'node:crypto';

export function newTradeId() {
  return 'T-' + ulid();
}

export function newSalt() {
  return crypto.randomBytes(16).toString('hex');
}
