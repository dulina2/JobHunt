import crypto from 'crypto';
import type { RequestHandler } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { AppError } from './AppError.js';

export const RESUME_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const RESUME_STORAGE_DIR = path.resolve(process.cwd(), 'server', 'uploads', 'resumes');

const SAFE_STORAGE_KEY_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(pdf|docx)$/i;

export interface SavedResumeMetadata {
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: RESUME_MAX_BYTES,
    files: 1,
    fields: 10,
  },
});

export const resumeUploadMiddleware: RequestHandler = (req, res, next) => {
  upload.single('resume')(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(new AppError('Resume file must not exceed 5 MB', 400, 'FILE_TOO_LARGE'));
        return;
      }
      next(new AppError(`Invalid file upload: ${err.message}`, 400, 'INVALID_UPLOAD'));
      return;
    }

    next(err);
  });
};

function detectResumeSignature(
  buffer: Buffer,
  originalName: string,
): { extension: 'pdf' | 'docx'; mimeType: string } | null {
  // PDF starts with "%PDF-" (0x25 0x50 0x44 0x46 0x2D)
  if (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return { extension: 'pdf', mimeType: 'application/pdf' };
  }

  // DOCX is a ZIP container starting with PK\x03\x04 and carrying a .docx extension
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04 &&
    originalName.toLowerCase().endsWith('.docx')
  ) {
    return {
      extension: 'docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };
  }

  return null;
}

export function sanitizeOriginalFilename(rawName: string): string {
  const base = path.basename(rawName || 'resume.pdf');
  const withoutControls = Array.from(base)
    .map((ch) => {
      const code = ch.codePointAt(0) ?? 0;
      return code < 32 || code === 127 ? '_' : ch;
    })
    .join('');
  const cleaned = withoutControls
    .replace(/[<>:"/\\|?*]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned || 'resume.pdf').slice(0, 180);
}

/**
 * Resolves a validated storageKey strictly within RESUME_STORAGE_DIR.
 */
export function resolveConfinedResumePath(storageKey: string): string {
  if (!SAFE_STORAGE_KEY_REGEX.test(storageKey)) {
    throw new AppError('Invalid resume storage key', 400, 'INVALID_RESUME_KEY');
  }

  const resolved = path.resolve(RESUME_STORAGE_DIR, storageKey);
  if (!resolved.startsWith(`${RESUME_STORAGE_DIR}${path.sep}`)) {
    throw new AppError('Invalid resume path', 400, 'INVALID_RESUME_PATH');
  }
  return resolved;
}

export async function inspectAndSaveResume(
  file: Express.Multer.File,
): Promise<SavedResumeMetadata> {
  if (!file.buffer || file.buffer.length === 0) {
    throw new AppError('Uploaded resume file is empty', 400, 'EMPTY_FILE');
  }
  if (file.buffer.length > RESUME_MAX_BYTES) {
    throw new AppError('Resume file must not exceed 5 MB', 400, 'FILE_TOO_LARGE');
  }

  const detected = detectResumeSignature(file.buffer, file.originalname);
  if (!detected) {
    throw new AppError(
      'Unsupported resume format. Only valid PDF or DOCX files are accepted.',
      400,
      'UNSUPPORTED_RESUME_TYPE',
    );
  }

  const storageKey = `${crypto.randomUUID()}.${detected.extension}`;
  const targetPath = resolveConfinedResumePath(storageKey);

  await fs.promises.mkdir(RESUME_STORAGE_DIR, { recursive: true });
  await fs.promises.writeFile(targetPath, file.buffer, { flag: 'wx', mode: 0o600 });

  return {
    storageKey,
    originalName: sanitizeOriginalFilename(file.originalname),
    mimeType: detected.mimeType,
    sizeBytes: file.buffer.length,
  };
}

export async function deleteStoredResume(storageKey: string | null | undefined): Promise<void> {
  if (!storageKey) return;
  try {
    const targetPath = resolveConfinedResumePath(storageKey);
    await fs.promises.unlink(targetPath);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT') {
      // Non-fatal cleanup error; swallow after avoiding directory traversal
    }
  }
}
