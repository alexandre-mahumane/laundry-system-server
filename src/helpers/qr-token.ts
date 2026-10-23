import { createHmac, timingSafeEqual } from 'crypto';
import { env } from '../config/env';

const SEP = ':';
const TTL_MS = 365 * 24 * 60 * 60 * 1000; // 1 year

function sign(payload: string): string {
  return createHmac('sha256', env.JWT_SECRET).update(payload).digest('base64url');
}

/** Generates a URL-safe signed token for a specific order. */
export function createOrderToken(orderId: string): string {
  const exp = Date.now() + TTL_MS;
  const payload = `${orderId}${SEP}${exp}`;
  const mac = sign(payload);
  return Buffer.from(`${payload}${SEP}${mac}`).toString('base64url');
}

/** Returns the orderId if the token is valid, or null otherwise. */
export function verifyOrderToken(token: string): string | null {
  try {
    const raw = Buffer.from(token, 'base64url').toString();
    const lastColon = raw.lastIndexOf(SEP);
    if (lastColon < 0) return null;
    const payload = raw.slice(0, lastColon);
    const mac = raw.slice(lastColon + 1);

    const expected = sign(payload);
    const macBuf = Buffer.from(mac);
    const expBuf = Buffer.from(expected);
    if (macBuf.length !== expBuf.length || !timingSafeEqual(macBuf, expBuf)) return null;

    const secondColon = payload.indexOf(SEP);
    if (secondColon < 0) return null;
    const orderId = payload.slice(0, secondColon);
    const exp = parseInt(payload.slice(secondColon + 1), 10);
    if (Date.now() > exp) return null;

    return orderId;
  } catch {
    return null;
  }
}
