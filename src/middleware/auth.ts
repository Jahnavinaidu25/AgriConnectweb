import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';

const BOOTSTRAP_ADMIN_EMAIL = 'jahnavinaidu855@gmail.com';
const IN_MEMORY_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env['SESSION_SECRET'] || IN_MEMORY_SESSION_SECRET;
}

export function normalizePhoneDigits(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10);
  }
  return digits;
}

export interface AuthActor {
  uid: string;
  authType: 'firebase' | 'phone';
  email?: string;
  phone?: string;
  isAdmin: boolean;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  actor?: AuthActor;
}

interface PhoneSessionPayload {
  uid: string;
  phone: string;
  authType: 'phone';
  exp: number;
}

export function signPhoneSessionToken(rawPhone: string): {
  token: string;
  uid: string;
  normalizedPhone: string;
} {
  const digits = normalizePhoneDigits(rawPhone);
  if (digits.length < 10) {
    throw new Error('Invalid phone number for session.');
  }
  const normalizedPhone = `+91 ${digits}`;
  const uid = `phone_${digits}`;
  const payload: PhoneSessionPayload = {
    uid,
    phone: normalizedPhone,
    authType: 'phone',
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');

  return {
    token: `ac_phone.${encodedPayload}.${sig}`,
    uid,
    normalizedPhone,
  };
}

export function verifyPhoneSessionToken(token: string): PhoneSessionPayload | null {
  if (!token.startsWith('ac_phone.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as PhoneSessionPayload;
    if (
      parsed.authType !== 'phone' ||
      typeof parsed.uid !== 'string' ||
      !parsed.uid.startsWith('phone_') ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  if (token.startsWith('ac_phone.')) {
    const phonePayload = verifyPhoneSessionToken(token);
    if (!phonePayload) {
      res.status(401).json({ error: 'Unauthorized: Invalid phone session token' });
      return;
    }
    req.actor = {
      uid: phonePayload.uid,
      authType: 'phone',
      phone: phonePayload.phone,
      isAdmin: false,
    };
    next();
    return;
  }

  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) {
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.actor = {
      uid: decoded.uid,
      authType: 'firebase',
      email: decoded.email,
      isAdmin: decoded.email === BOOTSTRAP_ADMIN_EMAIL && decoded.email_verified === true,
    };
    next();
    return;
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (
      code !== 'auth/argument-error' &&
      code !== 'auth/id-token-expired' &&
      code !== 'auth/id-token-revoked'
    ) {
      console.info(
        'Firebase ID token verification rejected:',
        error instanceof Error ? error.message : String(error),
      );
    }
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
    return;
  }
};
