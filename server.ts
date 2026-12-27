import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  APP_BUILD_ID,
  APP_RELEASE_NOTES_AR,
  APP_RELEASE_NOTES_EN,
  APP_VERSION,
  MANDATORY_UPDATE_HOURS,
} from './src/game/version';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Data store confined strictly to project .data directory
const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'attempts.json');
if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid store path configuration');
}

const SESSION_COOKIE = 'hamousa_sid';
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const DEFAULT_ATTEMPTS = 4;
const RECHARGE_AMOUNT = 4;
const RECHARGE_COOLDOWN_MS = 650;

// SHA-256 digest of the configured recharge code (env override supported via ATTEMPTS_RECHARGE_CODE)
const FALLBACK_CODE_SHA256 =
  '628f9ab64b0fe80cc4f936613e3af8e725f7190188742a222e93892f0266f01a';

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

function verifyRechargeCode(submitted: string): boolean {
  const cleaned = submitted.trim();
  if (!cleaned || cleaned.length > 64) return false;

  const envCode = (process.env.ATTEMPTS_RECHARGE_CODE ?? '').trim();
  const expectedHex = envCode.length > 0 ? sha256Hex(envCode) : FALLBACK_CODE_SHA256;
  const submittedHex = sha256Hex(cleaned);

  const a = Buffer.from(submittedHex, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

interface PlayerAttemptRecord {
  attempts: number;
  totalRecharges: number;
  lastRechargeAt: number;
  recentNonces: string[];
  updatedAt: number;
}

type AttemptStore = Record<string, PlayerAttemptRecord>;

function loadStore(): AttemptStore {
  try {
    if (!fs.existsSync(STORE_PATH)) return {};
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as AttemptStore;
  } catch {
    return {};
  }
}

function saveStore(store: AttemptStore): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = path.resolve(DATA_DIR, 'attempts.tmp');
    if (!tmp.startsWith(DATA_DIR + path.sep)) return;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmp, STORE_PATH);
  } catch {
    // Keep in-memory store functional if disk write fails
  }
}

const attemptStore: AttemptStore = loadStore();

function signPlayerId(playerId: string): string {
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(playerId, 'utf8')
    .digest('base64url');
  return `${playerId}.${sig}`;
}

function verifySignedToken(token: string | undefined): string | null {
  if (!token || typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const playerId = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!/^[a-f0-9-]{20,40}$/i.test(playerId)) return null;

  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(playerId, 'utf8')
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return null;
  return crypto.timingSafeEqual(a, b) ? playerId : null;
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

function isSafeOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (!origin || !host) {
    return req.headers['x-requested-with'] === 'hamousa-client';
  }
  try {
    const parsed = new URL(origin);
    return parsed.host === host.split(',')[0].trim();
  } catch {
    return false;
  }
}

function ensurePlayerSession(req: Request, res: Response): string {
  const cookies = parseCookies(req.headers.cookie);
  const existing = verifySignedToken(cookies[SESSION_COOKIE]);
  if (existing) return existing;

  const playerId = crypto.randomUUID();
  const signed = signPlayerId(playerId);
  const isHttps =
    req.secure ||
    (req.headers['x-forwarded-proto'] as string | undefined)?.includes('https') ||
    IS_PROD;
  const cookieAttrs = isHttps
    ? 'Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=31536000'
    : 'Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000';
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=${encodeURIComponent(signed)}; ${cookieAttrs}`);
  return playerId;
}

function getOrCreateRecord(playerId: string): PlayerAttemptRecord {
  if (!attemptStore[playerId]) {
    attemptStore[playerId] = {
      attempts: DEFAULT_ATTEMPTS,
      totalRecharges: 0,
      lastRechargeAt: 0,
      recentNonces: [],
      updatedAt: Date.now(),
    };
    saveStore(attemptStore);
  }
  return attemptStore[playerId];
}

// Per-IP basic rate guard for recharge attempts
const ipFailures = new Map<string, { count: number; resetAt: number }>();

function checkIpRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ipFailures.get(ip);
  if (!entry || now > entry.resetAt) return true;
  return entry.count < 25;
}

function noteIpFailure(ip: string) {
  const now = Date.now();
  const entry = ipFailures.get(ip);
  if (!entry || now > entry.resetAt) {
    ipFailures.set(ip, { count: 1, resetAt: now + 60_000 });
  } else {
    entry.count++;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/version', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host || '';
    const proto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0] || req.protocol || 'https';
    const appUrl = host ? `${proto}://${host.split(',')[0].trim()}` : '';
    res.json({
      version: APP_VERSION,
      buildId: APP_BUILD_ID,
      releasedAt: '2026-12-21T02:00:00Z',
      mandatoryAfterHours: MANDATORY_UPDATE_HOURS,
      notesAr: APP_RELEASE_NOTES_AR,
      notesEn: APP_RELEASE_NOTES_EN,
      appUrl,
    });
  });

  app.get('/api/attempts', (req, res) => {
    const playerId = ensurePlayerSession(req, res);
    const rec = getOrCreateRecord(playerId);
    res.json({
      attempts: rec.attempts,
      maxBaseAttempts: DEFAULT_ATTEMPTS,
      totalRecharges: rec.totalRecharges,
      serverVerified: true,
    });
  });

  app.post('/api/attempts/consume', (req, res) => {
    if (!isSafeOrigin(req)) {
      res.status(403).json({ error: 'forbidden_origin' });
      return;
    }
    const playerId = ensurePlayerSession(req, res);
    const rec = getOrCreateRecord(playerId);
    if (rec.attempts > 0) {
      rec.attempts -= 1;
      rec.updatedAt = Date.now();
      saveStore(attemptStore);
    }
    res.json({
      attempts: rec.attempts,
      maxBaseAttempts: DEFAULT_ATTEMPTS,
      totalRecharges: rec.totalRecharges,
      serverVerified: true,
    });
  });

  app.post('/api/attempts/recharge', (req, res) => {
    if (!isSafeOrigin(req)) {
      res.status(403).json({ error: 'forbidden_origin' });
      return;
    }
    const ip = req.ip || 'unknown';
    if (!checkIpRateLimit(ip)) {
      res.status(429).json({ error: 'too_many_attempts' });
      return;
    }

    const body = req.body as { code?: unknown; nonce?: unknown };
    const code = typeof body?.code === 'string' ? body.code : '';
    const nonce = typeof body?.nonce === 'string' ? body.nonce.slice(0, 64) : '';

    const playerId = ensurePlayerSession(req, res);
    const rec = getOrCreateRecord(playerId);
    const now = Date.now();

    if (nonce && rec.recentNonces.includes(nonce)) {
      res.json({
        ok: true,
        duplicate: true,
        attempts: rec.attempts,
        added: 0,
        totalRecharges: rec.totalRecharges,
        serverVerified: true,
      });
      return;
    }

    if (now - rec.lastRechargeAt < RECHARGE_COOLDOWN_MS) {
      res.status(429).json({ error: 'cooldown' });
      return;
    }

    if (!verifyRechargeCode(code)) {
      noteIpFailure(ip);
      res.status(400).json({ error: 'invalid_code', attempts: rec.attempts });
      return;
    }

    rec.attempts += RECHARGE_AMOUNT;
    rec.totalRecharges += 1;
    rec.lastRechargeAt = now;
    rec.updatedAt = now;
    if (nonce) {
      rec.recentNonces.push(nonce);
      if (rec.recentNonces.length > 25) rec.recentNonces.shift();
    }
    saveStore(attemptStore);

    res.json({
      ok: true,
      attempts: rec.attempts,
      added: RECHARGE_AMOUNT,
      totalRecharges: rec.totalRecharges,
      serverVerified: true,
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Hamousa server listening on http://localhost:${PORT}`);
  });
}

void startServer();
