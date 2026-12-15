import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import type { Request, Response, NextFunction } from 'express';

const FALLBACK_HMAC_KEY = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : FALLBACK_HMAC_KEY;
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
}

export function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifySecret(plain: string, stored: string): boolean {
  if (!stored || !stored.startsWith('scrypt$')) return false;
  const parts = stored.split('$');
  if (parts.length !== 3) return false;
  const [, salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  try {
    const derived = crypto.scryptSync(plain, salt, 64);
    const expected = Buffer.from(hexHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateSixDigitCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtpCode(email: string, purpose: string, code: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${email.trim().toLowerCase()}|${purpose}|${code.trim()}`)
    .digest('hex');
}

export function verifyOtpCode(
  email: string,
  purpose: string,
  code: string,
  storedHash: string
): boolean {
  const candidate = hashOtpCode(email, purpose, code);
  return timingSafeStringEqual(candidate, storedHash);
}

// ============================================================================
// Sliding-window Rate Limiter
// ============================================================================

interface RateLimitOptions {
  windowMs: number;
  max: number;
  message: string;
}

export function createRateLimiter(options: RateLimitOptions) {
  const hits = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${ip}:${req.path}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const recent = (hits.get(key) || []).filter((ts) => ts > cutoff);

    if (recent.length >= options.max) {
      res.status(429).json({ error: options.message });
      return;
    }

    recent.push(now);
    hits.set(key, recent);

    if (hits.size > 5000) {
      for (const [entryKey, timestamps] of hits.entries()) {
        if (timestamps.every((ts) => ts <= cutoff)) {
          hits.delete(entryKey);
        }
      }
    }

    next();
  };
}

// ============================================================================
// Safe File Upload Validation & Confined Disk Storage
// ============================================================================

export type AllowedUploadExt = '.pdf' | '.doc' | '.docx';

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

function matchesMagicBytes(buffer: Buffer, ext: AllowedUploadExt): boolean {
  if (buffer.length < 4) return false;
  if (ext === '.pdf') {
    return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === '.docx') {
    // ZIP archive header (OOXML)
    return (
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      (buffer[2] === 0x03 || buffer[2] === 0x05) &&
      (buffer[3] === 0x04 || buffer[3] === 0x06)
    );
  }
  if (ext === '.doc') {
    // OLE2 Compound Document OR RTF header (Word-compatible .doc)
    const isOle =
      buffer.length >= 8 &&
      buffer[0] === 0xd0 &&
      buffer[1] === 0xcf &&
      buffer[2] === 0x11 &&
      buffer[3] === 0xe0;
    const isRtf = buffer.subarray(0, 5).toString('ascii') === '{\\rtf';
    return isOle || isRtf;
  }
  return false;
}

export function sanitizeDisplayFilename(originalName: string): string {
  const base = path.basename(originalName || 'document').replace(/[\r\n\0<>:"/\\|?*]+/g, '_');
  return base.trim().slice(0, 200) || 'manuscript';
}

export function validateAndStoreUpload(params: {
  buffer: Buffer;
  originalName: string;
  allowedExts: AllowedUploadExt[];
  uploadsDir: string;
  prefix: string;
}): { storedFileName: string; displayFileName: string; sizeBytes: number } {
  const displayFileName = sanitizeDisplayFilename(params.originalName);
  const ext = path.extname(displayFileName).toLowerCase() as AllowedUploadExt;

  if (!params.allowedExts.includes(ext)) {
    throw new Error(
      `Unsupported file format. Allowed formats: ${params.allowedExts.join(', ')}.`
    );
  }

  if (params.buffer.length === 0 || params.buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Uploaded file must be between 1 byte and 25 MB.');
  }

  if (!matchesMagicBytes(params.buffer, ext)) {
    throw new Error(
      `The uploaded file contents do not match a valid ${ext.toUpperCase()} document.`
    );
  }

  const storedFileName = `${params.prefix}_${Date.now()}_${crypto.randomBytes(8).toString('hex')}${ext}`;
  const targetPath = resolveConfinedUploadPath(params.uploadsDir, storedFileName);
  fs.writeFileSync(targetPath, params.buffer);

  return {
    storedFileName,
    displayFileName,
    sizeBytes: params.buffer.length,
  };
}

export function resolveConfinedUploadPath(uploadsDir: string, storedFileName: string): string {
  if (
    !storedFileName ||
    storedFileName.includes('/') ||
    storedFileName.includes('\\') ||
    storedFileName.includes('..') ||
    storedFileName.includes('\0')
  ) {
    throw new Error('Invalid file identifier.');
  }
  const base = path.resolve(uploadsDir);
  const resolved = path.resolve(base, storedFileName);
  if (!resolved.startsWith(base + path.sep)) {
    throw new Error('File path outside permitted storage directory.');
  }
  return resolved;
}

export function getContentTypeForFilename(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (lower.endsWith('.doc')) return 'application/msword';
  return 'application/octet-stream';
}

// ============================================================================
// Transactional Email Service (SMTP via Nodemailer when configured)
// ============================================================================

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
}): Promise<{ sent: boolean; smtpConfigured: boolean; error?: string }> {
  if (!isSmtpConfigured()) {
    return { sent: false, smtpConfigured: false };
  }

  try {
    const port = Number(process.env.SMTP_PORT) || 587;
    const secure =
      process.env.SMTP_SECURE === 'true' || port === 465;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST!.trim(),
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER!.trim(),
        pass: process.env.SMTP_PASS!.trim(),
      },
    });

    const from =
      process.env.SMTP_FROM?.trim() ||
      `JurisNova Law Review <${process.env.SMTP_USER!.trim()}>`;

    await transporter.sendMail({
      from,
      to: params.to,
      replyTo: params.replyTo,
      subject: params.subject,
      text: params.text,
    });

    return { sent: true, smtpConfigured: true };
  } catch (err) {
    return {
      sent: false,
      smtpConfigured: true,
      error: err instanceof Error ? err.message : 'SMTP delivery failed.',
    };
  }
}
