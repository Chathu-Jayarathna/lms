import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';
import crypto from 'crypto';
import { Buffer } from 'node:buffer';
import { logger } from '../utils/logger.js';
import { ApiError } from '../utils/apiError.js';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';

const execFileAsync = promisify(execFile);

export type StoredFileCategory =
  | 'COURSE_MATERIAL'
  | 'LESSON_ATTACHMENT'
  | 'ASSIGNMENT_ATTACHMENT'
  | 'STUDENT_SUBMISSION'
  | 'TRAINER_FEEDBACK'
  | 'PROFILE_IMAGE';

export interface StoredFileRecord {
  fileId: string;
  originalName: string;
  sanitizedName: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  sha256Checksum: string;
  category: StoredFileCategory;
  uploaderId: string;
  courseId?: string;
  lessonId?: string;
  assignmentId?: string;
  submissionId?: string;
  recipientUserId?: string;
  isSubmission?: boolean;
  scanStatus: 'CLEAN' | 'REJECTED';
  scanEngine: string;
  scanDetails?: string;
  versionGroupId: string;
  versionNumber: number;
  isLatestVersion: boolean;
  retentionDays?: number;
  expiresAt?: Date;
  deletedAt?: Date;
  deletedById?: string;
  downloadUrl: string;
  createdAt: Date;
}

export interface SaveFileContext {
  uploaderId: string;
  courseId?: string;
  lessonId?: string;
  assignmentId?: string;
  submissionId?: string;
  recipientUserId?: string;
  isSubmission?: boolean;
  category?: StoredFileCategory;
  versionOfFileId?: string;
  retentionDays?: number;
}

export interface IStorageService {
  uploadDir: string;
  validateFile(
    originalName: string,
    mimeType: string,
    sizeBytes: number,
    fileBuffer?: Buffer,
    options?: { category?: StoredFileCategory }
  ): { isValid: boolean; error?: string };
  saveFile(
    fileBuffer: Buffer,
    originalName: string,
    mimeType: string,
    context: SaveFileContext
  ): Promise<StoredFileRecord>;
  getFile(
    fileId: string,
    options?: { includeDeleted?: boolean }
  ): Promise<{ buffer: Buffer; metadata: StoredFileRecord } | null>;
  getFileStream?(
    fileId: string,
    range?: { start: number; end: number },
    options?: { includeDeleted?: boolean }
  ): Promise<{ stream: fs.ReadStream; metadata: StoredFileRecord } | null>;
  getMetadata(
    fileId: string,
    options?: { includeDeleted?: boolean }
  ): Promise<StoredFileRecord | null>;
  listVersions(fileId: string): Promise<StoredFileRecord[]>;
  listCourseFiles(courseId: string): Promise<StoredFileRecord[]>;
  softDeleteFile(fileId: string, deletedById: string): Promise<StoredFileRecord | null>;
  deleteFile(fileId: string): Promise<boolean>;
  generateSignedDownloadToken(fileId: string, userId: string, expiresInSeconds?: number): string;
  verifySignedDownloadToken(
    fileId: string,
    token: string
  ): { isValid: boolean; userId?: string; error?: string };
  cleanupOrphanedFiles(maxAgeMs?: number): Promise<{
    removedBinaries: string[];
    removedMetadata: string[];
    purgedExpired: string[];
    cleanedCount: number;
  }>;
  clearMemoryCache?(): void;
}

export class LocalStorageService implements IStorageService {
  public uploadDir: string;
  private fileRegistry: Map<string, StoredFileRecord> = new Map();

  public readonly MAX_FILE_SIZE = env.STORAGE_MAX_FILE_BYTES || 25 * 1024 * 1024;
  public readonly MAX_AVATAR_SIZE = env.STORAGE_AVATAR_MAX_BYTES || 5 * 1024 * 1024;

  private readonly FORBIDDEN_EXTENSIONS = new Set([
    '.exe', '.dll', '.bat', '.cmd', '.sh', '.bash', '.bin',
    '.php', '.phtml', '.php3', '.php4', '.php5', '.phps',
    '.pl', '.cgi', '.py', '.js', '.mjs', '.cjs', '.jse',
    '.vbs', '.vbe', '.ps1', '.scr', '.jar', '.apk', '.com',
    '.msi', '.jsp', '.asp', '.aspx', '.hta', '.wsf', '.ws',
    '.wsh', '.lnk', '.reg', '.html', '.htm', '.xhtml',
    '.docm', '.xlsm', '.pptm',
  ]);

  private readonly ALLOWED_MIME_TYPES = new Set([
    // Documents
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'text/markdown',
    'text/csv',
    // Media & Audio
    'video/mp4',
    'video/webm',
    'audio/mpeg',
    'audio/wav',
    'audio/webm',
    // Images
    'image/png',
    'image/jpeg',
    'image/gif',
    'image/webp',
    'image/svg+xml',
    // Archives & Resources
    'application/zip',
    'application/x-zip-compressed',
  ]);

  private readonly PROFILE_IMAGE_MIME_TYPES = new Set([
    'image/png',
    'image/jpeg',
    'image/gif',
    'image/webp',
  ]);

  private readonly EXTENSION_MIME_COMPATIBILITY: Record<string, string[]> = {
    '.pdf': ['application/pdf'],
    '.doc': ['application/msword'],
    '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip'],
    '.ppt': ['application/vnd.ms-powerpoint'],
    '.pptx': ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'application/zip'],
    '.xls': ['application/vnd.ms-excel'],
    '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip'],
    '.txt': ['text/plain'],
    '.md': ['text/markdown', 'text/plain'],
    '.csv': ['text/csv', 'text/plain'],
    '.mp4': ['video/mp4'],
    '.webm': ['video/webm', 'audio/webm'],
    '.mp3': ['audio/mpeg'],
    '.wav': ['audio/wav'],
    '.png': ['image/png'],
    '.jpg': ['image/jpeg'],
    '.jpeg': ['image/jpeg'],
    '.gif': ['image/gif'],
    '.webp': ['image/webp'],
    '.svg': ['image/svg+xml'],
    '.zip': ['application/zip', 'application/x-zip-compressed'],
  };

  constructor(customUploadDir?: string) {
    const defaultBackendUploads = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      '../../uploads'
    );
    this.uploadDir = customUploadDir || env.UPLOAD_DIR || defaultBackendUploads;
    if (!fs.existsSync(this.uploadDir)) {
      try {
        fs.mkdirSync(this.uploadDir, { recursive: true });
      } catch (err) {
        logger.warn('Could not create upload directory', { error: String(err) });
      }
    } else {
      this.loadRegistryFromDisk();
    }
  }

  private ensureUploadDir(): void {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  private resolveSafePath(fileName: string): string {
    const rootDir = path.resolve(this.uploadDir);
    const resolved = path.resolve(rootDir, path.basename(fileName));
    if (resolved !== rootDir && !resolved.startsWith(rootDir + path.sep)) {
      throw ApiError.badRequest('Illegal storage path resolution detected.', 'PATH_TRAVERSAL_BLOCKED');
    }
    return resolved;
  }

  private sanitizeDisplayFilename(originalName: string): string {
    const base = path.basename(originalName);
    // Strip control characters, newlines, and quotes that could corrupt headers
    const cleaned = base.replace(/[\r\n\t\0"<>|?*]/g, '_').trim();
    return cleaned || 'resource.bin';
  }

  private deserializeRecord(raw: any): StoredFileRecord {
    return {
      fileId: raw.fileId || raw.id,
      originalName: raw.originalName,
      sanitizedName: raw.sanitizedName,
      mimeType: raw.mimeType,
      extension: raw.extension || path.extname(raw.sanitizedName || '').toLowerCase(),
      sizeBytes: Number(raw.sizeBytes),
      sha256Checksum: raw.sha256Checksum || '',
      category: (raw.category as StoredFileCategory) || (raw.isSubmission ? 'STUDENT_SUBMISSION' : 'COURSE_MATERIAL'),
      uploaderId: raw.uploaderId,
      ...(raw.courseId ? { courseId: raw.courseId } : {}),
      ...(raw.lessonId ? { lessonId: raw.lessonId } : {}),
      ...(raw.assignmentId ? { assignmentId: raw.assignmentId } : {}),
      ...(raw.submissionId ? { submissionId: raw.submissionId } : {}),
      ...(raw.recipientUserId ? { recipientUserId: raw.recipientUserId } : {}),
      ...(raw.isSubmission ? { isSubmission: true } : {}),
      scanStatus: (raw.scanStatus as 'CLEAN' | 'REJECTED') || 'CLEAN',
      scanEngine: raw.scanEngine || 'BUILTIN_HEURISTIC',
      ...(raw.scanDetails ? { scanDetails: raw.scanDetails } : {}),
      versionGroupId: raw.versionGroupId || raw.fileId || raw.id,
      versionNumber: Number(raw.versionNumber) || 1,
      isLatestVersion: raw.isLatestVersion !== false,
      ...(raw.retentionDays !== undefined && raw.retentionDays !== null
        ? { retentionDays: Number(raw.retentionDays) }
        : {}),
      ...(raw.expiresAt ? { expiresAt: new Date(raw.expiresAt) } : {}),
      ...(raw.deletedAt ? { deletedAt: new Date(raw.deletedAt) } : {}),
      ...(raw.deletedById ? { deletedById: raw.deletedById } : {}),
      downloadUrl: raw.downloadUrl || `/api/v1/uploads/files/${raw.fileId || raw.id}/download`,
      createdAt: raw.createdAt ? new Date(raw.createdAt) : new Date(),
    };
  }

  private loadRegistryFromDisk(): void {
    try {
      const files = fs.readdirSync(this.uploadDir);
      for (const file of files) {
        if (file.endsWith('.meta.json')) {
          const metaPath = this.resolveSafePath(file);
          try {
            const raw = fs.readFileSync(metaPath, 'utf8');
            const parsed = JSON.parse(raw);
            if (parsed && (parsed.fileId || parsed.id) && parsed.sanitizedName) {
              const record = this.deserializeRecord(parsed);
              this.fileRegistry.set(record.fileId, record);
            }
          } catch {
            // Ignore single corrupted metadata file
          }
        }
      }
    } catch (err) {
      logger.warn('Could not rehydrate storage registry from disk', { error: String(err) });
    }
  }

  public clearMemoryCache(): void {
    this.fileRegistry.clear();
  }

  public validateFile(
    originalName: string,
    mimeType: string,
    sizeBytes: number,
    fileBuffer?: Buffer,
    options?: { category?: StoredFileCategory }
  ): { isValid: boolean; error?: string } {
    const category = options?.category;
    const effectiveLimit = category === 'PROFILE_IMAGE' ? this.MAX_AVATAR_SIZE : this.MAX_FILE_SIZE;

    if (sizeBytes <= 0 || (fileBuffer && fileBuffer.length === 0)) {
      return {
        isValid: false,
        error: 'Uploaded file is empty (0 bytes). Please upload a valid non-empty file.',
      };
    }

    if (sizeBytes > effectiveLimit) {
      const maxMb = Math.round(effectiveLimit / (1024 * 1024));
      return {
        isValid: false,
        error: `File size exceeds the maximum permitted limit of ${maxMb} MB (${(sizeBytes / (1024 * 1024)).toFixed(2)} MB uploaded).`,
      };
    }

    if (!originalName || typeof originalName !== 'string') {
      return { isValid: false, error: 'Original filename must be provided.' };
    }

    // Path traversal & control-char defense in original name
    if (
      originalName.includes('..') ||
      originalName.includes('/') ||
      originalName.includes('\\') ||
      originalName.includes('\0')
    ) {
      return { isValid: false, error: 'Filename contains illegal path traversal characters.' };
    }

    const ext = path.extname(originalName).toLowerCase();

    if (this.FORBIDDEN_EXTENSIONS.has(ext)) {
      return {
        isValid: false,
        error: `Executable file type (${ext}) is strictly prohibited for security reasons.`,
      };
    }

    if (category === 'PROFILE_IMAGE') {
      if (!this.PROFILE_IMAGE_MIME_TYPES.has(mimeType) || !['.png', '.jpg', '.jpeg', '.gif', '.webp'].includes(ext)) {
        return {
          isValid: false,
          error: 'Profile images must be a valid PNG, JPEG, GIF, or WEBP image (max 5 MB).',
        };
      }
    } else if (!this.ALLOWED_MIME_TYPES.has(mimeType)) {
      return {
        isValid: false,
        error: `MIME type '${mimeType}' is not supported. Supported formats include PDF, Word, PowerPoint, Excel, CSV, text, images, MP4/MP3 media, and ZIP archives.`,
      };
    }

    if (ext && this.EXTENSION_MIME_COMPATIBILITY[ext]) {
      if (!this.EXTENSION_MIME_COMPATIBILITY[ext].includes(mimeType)) {
        return {
          isValid: false,
          error: `File extension '${ext}' does not match declared MIME type '${mimeType}'.`,
        };
      }
    } else if (ext && !this.EXTENSION_MIME_COMPATIBILITY[ext]) {
      return {
        isValid: false,
        error: `File extension '${ext}' is not in the approved educational file allowlist.`,
      };
    }

    if (fileBuffer && fileBuffer.length > 0) {
      const malwareCheck = this.scanForMalware(fileBuffer, mimeType, ext);
      if (!malwareCheck.isClean) {
        return { isValid: false, error: malwareCheck.threat };
      }

      const magicCheck = this.verifyMagicBytes(fileBuffer, mimeType, ext);
      if (!magicCheck.isValid) {
        return { isValid: false, error: magicCheck.error };
      }
    }

    return { isValid: true };
  }

  private verifyMagicBytes(
    buffer: Buffer,
    mimeType: string,
    ext: string
  ): { isValid: boolean; error?: string } {
    if (mimeType === 'application/pdf' || ext === '.pdf') {
      if (buffer.length < 5 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
        return { isValid: false, error: 'Corrupted or spoofed PDF document: missing %PDF- header.' };
      }
    }

    if (mimeType === 'image/png' || ext === '.png') {
      const pngHeader = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
      if (buffer.length < 8 || !pngHeader.every((b, i) => buffer[i] === b)) {
        return { isValid: false, error: 'Corrupted or spoofed PNG image: invalid magic header.' };
      }
    }

    if (mimeType === 'image/jpeg' || ext === '.jpg' || ext === '.jpeg') {
      if (buffer.length < 3 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
        return { isValid: false, error: 'Corrupted or spoofed JPEG image: invalid magic header.' };
      }
    }

    if (mimeType === 'image/gif' || ext === '.gif') {
      const header = buffer.subarray(0, 6).toString('ascii');
      if (buffer.length < 6 || (header !== 'GIF87a' && header !== 'GIF89a')) {
        return { isValid: false, error: 'Corrupted or spoofed GIF image: invalid GIF header.' };
      }
    }

    if (mimeType === 'image/webp' || ext === '.webp') {
      if (
        buffer.length < 12 ||
        buffer.subarray(0, 4).toString('ascii') !== 'RIFF' ||
        buffer.subarray(8, 12).toString('ascii') !== 'WEBP'
      ) {
        return { isValid: false, error: 'Corrupted or spoofed WEBP image: invalid RIFF/WEBP header.' };
      }
    }

    if (
      mimeType === 'application/zip' ||
      mimeType === 'application/x-zip-compressed' ||
      mimeType.includes('openxmlformats') ||
      ['.zip', '.docx', '.pptx', '.xlsx'].includes(ext)
    ) {
      if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
        return { isValid: false, error: 'Corrupted archive or Office document: invalid ZIP/PK header.' };
      }
    }

    if (['text/plain', 'text/markdown', 'text/csv'].includes(mimeType) || ['.txt', '.md', '.csv'].includes(ext)) {
      const checkLength = Math.min(buffer.length, 4096);
      for (let i = 0; i < checkLength; i++) {
        if (buffer[i] === 0x00) {
          return { isValid: false, error: 'Binary null bytes detected in text document.' };
        }
      }
    }

    return { isValid: true };
  }

  private scanForMalware(
    buffer: Buffer,
    mimeType: string,
    ext = ''
  ): { isClean: boolean; threat?: string } {
    if (buffer.length >= 2) {
      if (buffer[0] === 0x4d && buffer[1] === 0x5a) {
        return { isClean: false, threat: 'Malicious payload detected: Windows executable (MZ header) disguised as document.' };
      }
      if (buffer[0] === 0x23 && buffer[1] === 0x21) {
        return { isClean: false, threat: 'Malicious payload detected: Shell script executable (shebang header) disguised as document.' };
      }
    }

    if (buffer.length >= 4) {
      if (buffer[0] === 0x7f && buffer.subarray(1, 4).toString('ascii') === 'ELF') {
        return { isClean: false, threat: 'Malicious payload detected: Linux ELF binary disguised as document.' };
      }
      if (buffer[0] === 0xca && buffer[1] === 0xfe && buffer[2] === 0xba && buffer[3] === 0xbe) {
        return { isClean: false, threat: 'Malicious payload detected: Compiled Java class binary disguised as document.' };
      }
    }

    // Standard EICAR antivirus test signature (full buffer scan)
    if (buffer.includes(Buffer.from('EICAR-STANDARD-ANTIVIRUS-TEST-FILE'))) {
      return {
        isClean: false,
        threat: 'Malicious payload detected: EICAR antivirus test signature blocked.',
      };
    }

    // Embedded PHP marker check (full buffer scan up to file size limit)
    if (buffer.includes(Buffer.from('<?php')) || buffer.includes(Buffer.from('<?='))) {
      return { isClean: false, threat: 'Malicious payload detected: Embedded PHP code in uploaded asset.' };
    }

    // Active JavaScript/Launch action check inside PDF documents
    if (mimeType === 'application/pdf' || ext === '.pdf') {
      const pdfText = buffer.toString('latin1');
      if (/\/(JavaScript|JS|Launch)\b/i.test(pdfText)) {
        return {
          isClean: false,
          threat: 'Potentially unsafe PDF detected: Embedded JavaScript or Launch action is prohibited.',
        };
      }
    }

    // ZIP archive scan: block archives carrying dangerous executable extensions inside local headers
    if (mimeType === 'application/zip' || mimeType === 'application/x-zip-compressed' || ext === '.zip') {
      const zipEntries = buffer.toString('latin1').split(String.fromCharCode(0));
      const dangerousEntryPattern = /\.(exe|dll|bat|cmd|ps1|vbs|vbe|sh|php|hta|msi|scr)$/i;
      if (zipEntries.some((entry) => dangerousEntryPattern.test(entry.trim()))) {
        return {
          isClean: false,
          threat: 'Malicious archive rejected: ZIP contains prohibited executable file entries.',
        };
      }
    }

    // SVG XSS check: reject active script tags, event handlers, javascript: URIs, and foreignObject
    if (mimeType === 'image/svg+xml' || ext === '.svg') {
      const svgText = buffer.toString('utf8');
      if (
        /<script[\s>]/i.test(svgText) ||
        /javascript:/i.test(svgText) ||
        /\bon\w+\s*=/i.test(svgText) ||
        /<foreignObject[\s>]/i.test(svgText)
      ) {
        return {
          isClean: false,
          threat: 'Cross-Site Scripting (XSS) detected: SVG contains active scripts or event handlers.',
        };
      }
    }

    return { isClean: true };
  }

  private async runOptionalClamAvScan(
    buffer: Buffer,
    fileId: string
  ): Promise<{ isClean: boolean; scanEngine: string; scanDetails: string; threat?: string }> {
    if (!env.ENABLE_CLAMAV_SCAN) {
      return {
        isClean: true,
        scanEngine: 'BUILTIN_HEURISTIC',
        scanDetails: 'Zero-cost magic-byte, EICAR, archive, PDF script & XSS heuristic checks passed.',
      };
    }

    this.ensureUploadDir();
    const quarantineDir = path.join(this.uploadDir, '.quarantine');
    if (!fs.existsSync(quarantineDir)) {
      fs.mkdirSync(quarantineDir, { recursive: true });
    }
    const tempPath = path.join(quarantineDir, `${fileId}.scan.tmp`);

    try {
      await fs.promises.writeFile(tempPath, buffer);
      await execFileAsync(env.CLAMAV_PATH, ['--no-summary', tempPath], { timeout: 30000 });
      return {
        isClean: true,
        scanEngine: 'CLAMAV+BUILTIN_HEURISTIC',
        scanDetails: 'ClamAV CLI + built-in heuristic checks passed.',
      };
    } catch (err: any) {
      if (err?.code === 1) {
        return {
          isClean: false,
          scanEngine: 'CLAMAV',
          scanDetails: String(err.stdout || err.message || 'Malware signature matched'),
          threat: 'Malware detected by ClamAV scanner. Upload rejected.',
        };
      }
      logger.warn('ClamAV enabled but scanner unavailable; using built-in heuristic scanner.', {
        error: String(err?.message || err),
      });
      return {
        isClean: true,
        scanEngine: 'BUILTIN_HEURISTIC',
        scanDetails: 'Built-in heuristic checks passed (ClamAV binary unavailable on host).',
      };
    } finally {
      if (fs.existsSync(tempPath)) {
        await fs.promises.unlink(tempPath).catch(() => {});
      }
    }
  }

  public async saveFile(
    fileBuffer: Buffer,
    originalName: string,
    mimeType: string,
    context: SaveFileContext
  ): Promise<StoredFileRecord> {
    const resolvedCategory: StoredFileCategory =
      context.category || (context.isSubmission ? 'STUDENT_SUBMISSION' : 'COURSE_MATERIAL');

    const validation = this.validateFile(originalName, mimeType, fileBuffer.length, fileBuffer, {
      category: resolvedCategory,
    });
    if (!validation.isValid) {
      throw ApiError.badRequest(validation.error || 'Invalid file uploaded');
    }

    const fileId = crypto.randomUUID();
    const avResult = await this.runOptionalClamAvScan(fileBuffer, fileId);
    if (!avResult.isClean) {
      throw ApiError.badRequest(avResult.threat || 'Uploaded file failed security malware scan.', 'MALWARE_DETECTED');
    }

    this.ensureUploadDir();
    const ext = path.extname(originalName).toLowerCase();
    const sanitizedFileName = `${fileId}${ext}`;
    const targetPath = this.resolveSafePath(sanitizedFileName);
    const metaPath = this.resolveSafePath(`${fileId}.meta.json`);

    // Resolve optional versioning chain
    let versionGroupId: string = fileId;
    let versionNumber = 1;
    if (context.versionOfFileId) {
      const prior = await this.getMetadata(context.versionOfFileId, { includeDeleted: true });
      if (!prior) {
        throw ApiError.notFound(`Base file version ${context.versionOfFileId} not found.`);
      }
      versionGroupId = prior.versionGroupId || prior.fileId;
      const groupVersions = await this.listVersions(prior.fileId);
      const maxVer = groupVersions.reduce((max, item) => Math.max(max, item.versionNumber), prior.versionNumber || 1);
      versionNumber = maxVer + 1;

      // Mark older cached/disk versions in same group as not latest
      for (const prev of groupVersions) {
        if (prev.isLatestVersion) {
          prev.isLatestVersion = false;
          this.fileRegistry.set(prev.fileId, prev);
          const prevMetaPath = this.resolveSafePath(`${prev.fileId}.meta.json`);
          if (fs.existsSync(prevMetaPath)) {
            await fs.promises.writeFile(prevMetaPath, JSON.stringify(prev, null, 2), 'utf8').catch(() => {});
          }
        }
      }
      if (typeof (prisma as any).storedFile?.updateMany === 'function') {
        await (prisma as any).storedFile
          .updateMany({
            where: { versionGroupId },
            data: { isLatestVersion: false },
          })
          .catch(() => {});
      }
    }

    const effectiveRetentionDays =
      context.retentionDays !== undefined ? context.retentionDays : env.STORAGE_DEFAULT_RETENTION_DAYS;
    const expiresAt =
      effectiveRetentionDays && effectiveRetentionDays > 0
        ? new Date(Date.now() + effectiveRetentionDays * 24 * 60 * 60 * 1000)
        : undefined;

    const sha256Checksum = crypto.createHash('sha256').update(fileBuffer).digest('hex');

    await fs.promises.writeFile(targetPath, fileBuffer);

    const record: StoredFileRecord = {
      fileId,
      originalName: this.sanitizeDisplayFilename(originalName),
      sanitizedName: sanitizedFileName,
      mimeType,
      extension: ext,
      sizeBytes: fileBuffer.length,
      sha256Checksum,
      category: resolvedCategory,
      uploaderId: context.uploaderId,
      ...(context.courseId ? { courseId: context.courseId } : {}),
      ...(context.lessonId ? { lessonId: context.lessonId } : {}),
      ...(context.assignmentId ? { assignmentId: context.assignmentId } : {}),
      ...(context.submissionId ? { submissionId: context.submissionId } : {}),
      ...(context.recipientUserId ? { recipientUserId: context.recipientUserId } : {}),
      ...(context.isSubmission || resolvedCategory === 'STUDENT_SUBMISSION' ? { isSubmission: true } : {}),
      scanStatus: 'CLEAN',
      scanEngine: avResult.scanEngine,
      scanDetails: avResult.scanDetails,
      versionGroupId,
      versionNumber,
      isLatestVersion: true,
      ...(effectiveRetentionDays ? { retentionDays: effectiveRetentionDays } : {}),
      ...(expiresAt ? { expiresAt } : {}),
      downloadUrl: `/api/v1/uploads/files/${fileId}/download`,
      createdAt: new Date(),
    };

    try {
      await fs.promises.writeFile(metaPath, JSON.stringify(record, null, 2), 'utf8');
    } catch (err) {
      logger.error('Failed to write metadata sidecar for uploaded file', { fileId, error: String(err) });
    }

    if (typeof (prisma as any).storedFile?.create === 'function') {
      try {
        await (prisma as any).storedFile.create({
          data: {
            id: fileId,
            originalName: record.originalName,
            sanitizedName: record.sanitizedName,
            mimeType: record.mimeType,
            extension: record.extension,
            sizeBytes: record.sizeBytes,
            sha256Checksum: record.sha256Checksum,
            category: record.category,
            uploaderId: record.uploaderId,
            courseId: record.courseId ?? null,
            lessonId: record.lessonId ?? null,
            assignmentId: record.assignmentId ?? null,
            submissionId: record.submissionId ?? null,
            recipientUserId: record.recipientUserId ?? null,
            isSubmission: Boolean(record.isSubmission),
            scanStatus: record.scanStatus,
            scanEngine: record.scanEngine,
            scanDetails: record.scanDetails ?? null,
            versionGroupId: record.versionGroupId,
            versionNumber: record.versionNumber,
            isLatestVersion: record.isLatestVersion,
            retentionDays: record.retentionDays ?? null,
            expiresAt: record.expiresAt ?? null,
          },
        });
      } catch (err) {
        logger.warn('StoredFile DB sync skipped (unit mock fallback safe)', {
          fileId,
          error: String(err),
        });
      }
    }

    this.fileRegistry.set(fileId, record);

    logger.info('File saved successfully', {
      fileId,
      category: resolvedCategory,
      uploaderId: context.uploaderId,
      courseId: context.courseId,
      sizeBytes: fileBuffer.length,
      versionNumber,
    });

    return record;
  }

  public async getMetadata(
    fileId: string,
    options?: { includeDeleted?: boolean }
  ): Promise<StoredFileRecord | null> {
    if (!fileId || typeof fileId !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(fileId)) {
      return null;
    }

    let metadata = this.fileRegistry.get(fileId);

    if (!metadata && typeof (prisma as any).storedFile?.findUnique === 'function') {
      try {
        const dbRow = await (prisma as any).storedFile.findUnique({ where: { id: fileId } });
        if (dbRow) {
          metadata = this.deserializeRecord(dbRow);
          this.fileRegistry.set(fileId, metadata);
        }
      } catch {
        // Fallback to disk sidecar
      }
    }

    if (!metadata) {
      const metaPath = this.resolveSafePath(`${fileId}.meta.json`);
      if (fs.existsSync(metaPath)) {
        try {
          const raw = await fs.promises.readFile(metaPath, 'utf8');
          const parsed = JSON.parse(raw);
          if (parsed && (parsed.fileId === fileId || parsed.id === fileId)) {
            metadata = this.deserializeRecord(parsed);
            this.fileRegistry.set(fileId, metadata);
          }
        } catch {
          // Ignore malformed sidecar
        }
      }
    }

    if (!metadata) {
      return null;
    }

    if (!options?.includeDeleted && metadata.deletedAt) {
      return null;
    }

    if (metadata.expiresAt && metadata.expiresAt.getTime() <= Date.now()) {
      return null;
    }

    return metadata;
  }

  public async getFile(
    fileId: string,
    options?: { includeDeleted?: boolean }
  ): Promise<{ buffer: Buffer; metadata: StoredFileRecord } | null> {
    const metadata = await this.getMetadata(fileId, options);
    if (!metadata) {
      return null;
    }

    const filePath = this.resolveSafePath(metadata.sanitizedName);
    if (!fs.existsSync(filePath)) {
      return null;
    }

    const buffer = await fs.promises.readFile(filePath);
    return { buffer, metadata };
  }

  /**
   * Streams large files or HTTP byte-ranges directly from disk without buffering full payloads in RAM.
   */
  public async getFileStream(
    fileId: string,
    range?: { start: number; end: number },
    options?: { includeDeleted?: boolean }
  ): Promise<{ stream: fs.ReadStream; metadata: StoredFileRecord } | null> {
    const metadata = await this.getMetadata(fileId, options);
    if (!metadata) {
      return null;
    }

    const filePath = this.resolveSafePath(metadata.sanitizedName);
    if (!fs.existsSync(filePath)) {
      return null;
    }

    const stream = range
      ? fs.createReadStream(filePath, { start: range.start, end: range.end })
      : fs.createReadStream(filePath);
    return { stream, metadata };
  }

  public async listVersions(fileId: string): Promise<StoredFileRecord[]> {
    const base = await this.getMetadata(fileId, { includeDeleted: true });
    if (!base) return [];

    const groupId = base.versionGroupId || base.fileId;
    if (typeof (prisma as any).storedFile?.findMany === 'function') {
      try {
        const rows = await (prisma as any).storedFile.findMany({
          where: { versionGroupId: groupId, deletedAt: null },
          orderBy: { versionNumber: 'desc' },
        });
        if (rows.length > 0) {
          return rows.map((r: any) => this.deserializeRecord(r));
        }
      } catch {
        // Fallback to registry
      }
    }

    return Array.from(this.fileRegistry.values())
      .filter((r) => (r.versionGroupId || r.fileId) === groupId && !r.deletedAt)
      .sort((a, b) => b.versionNumber - a.versionNumber);
  }

  public async listCourseFiles(courseId: string): Promise<StoredFileRecord[]> {
    if (typeof (prisma as any).storedFile?.findMany === 'function') {
      try {
        const rows = await (prisma as any).storedFile.findMany({
          where: { courseId, deletedAt: null },
          orderBy: { createdAt: 'desc' },
        });
        return rows.map((r: any) => this.deserializeRecord(r));
      } catch {
        // Fallback to memory cache
      }
    }

    return Array.from(this.fileRegistry.values())
      .filter((r) => r.courseId === courseId && !r.deletedAt)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  public async softDeleteFile(fileId: string, deletedById: string): Promise<StoredFileRecord | null> {
    const metadata = await this.getMetadata(fileId, { includeDeleted: false });
    if (!metadata) return null;

    const deletedAt = new Date();
    const updated: StoredFileRecord = {
      ...metadata,
      deletedAt,
      deletedById,
      isLatestVersion: false,
    };

    this.fileRegistry.set(fileId, updated);
    const metaPath = this.resolveSafePath(`${fileId}.meta.json`);
    await fs.promises.writeFile(metaPath, JSON.stringify(updated, null, 2), 'utf8').catch(() => {});

    if (typeof (prisma as any).storedFile?.update === 'function') {
      await (prisma as any).storedFile
        .update({
          where: { id: fileId },
          data: { deletedAt, deletedById, isLatestVersion: false },
        })
        .catch(() => {});
    }

    return updated;
  }

  public async deleteFile(fileId: string): Promise<boolean> {
    if (!fileId || typeof fileId !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(fileId)) {
      return false;
    }

    let metadata = this.fileRegistry.get(fileId);
    const metaPath = this.resolveSafePath(`${fileId}.meta.json`);

    if (!metadata && fs.existsSync(metaPath)) {
      try {
        const raw = await fs.promises.readFile(metaPath, 'utf8');
        metadata = this.deserializeRecord(JSON.parse(raw));
      } catch {
        // Fall through
      }
    }

    if (!metadata && !fs.existsSync(metaPath)) {
      if (typeof (prisma as any).storedFile?.findUnique === 'function') {
        const dbRow = await (prisma as any).storedFile.findUnique({ where: { id: fileId } }).catch(() => null);
        if (dbRow) {
          metadata = this.deserializeRecord(dbRow);
        }
      }
      if (!metadata) return false;
    }

    if (metadata) {
      const filePath = this.resolveSafePath(metadata.sanitizedName);
      if (fs.existsSync(filePath)) {
        await fs.promises.unlink(filePath);
      }
    }

    if (fs.existsSync(metaPath)) {
      await fs.promises.unlink(metaPath);
    }

    if (typeof (prisma as any).storedFile?.delete === 'function') {
      await (prisma as any).storedFile.delete({ where: { id: fileId } }).catch(() => {});
    }

    this.fileRegistry.delete(fileId);
    return true;
  }

  public generateSignedDownloadToken(fileId: string, userId: string, expiresInSeconds = 3600): string {
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const data = `${fileId}:${userId}:${exp}`;
    const hmac = crypto.createHmac('sha256', env.JWT_SECRET).update(data).digest('hex');
    return `${exp}.${userId}.${hmac}`;
  }

  public verifySignedDownloadToken(
    fileId: string,
    token: string
  ): { isValid: boolean; userId?: string; error?: string } {
    if (!token || typeof token !== 'string') {
      return { isValid: false, error: 'Token missing or invalid.' };
    }

    const parts = token.split('.');
    if (parts.length !== 3) {
      return { isValid: false, error: 'Malformed token structure.' };
    }

    const expStr = parts[0];
    const userId = parts[1];
    const providedHmac = parts[2];
    if (!expStr || !userId || !providedHmac) {
      return { isValid: false, error: 'Malformed token structure.' };
    }
    const exp = parseInt(expStr, 10);
    if (isNaN(exp)) {
      return { isValid: false, error: 'Invalid expiration timestamp.' };
    }

    if (Math.floor(Date.now() / 1000) > exp) {
      return { isValid: false, error: 'Download token has expired.' };
    }

    if (!providedHmac || providedHmac.length !== 64 || !/^[a-f0-9]{64}$/i.test(providedHmac)) {
      return { isValid: false, error: 'Invalid token signature format.' };
    }

    const expectedData = `${fileId}:${userId}:${exp}`;
    const expectedHmac = crypto.createHmac('sha256', env.JWT_SECRET).update(expectedData).digest('hex');

    try {
      const providedBuf = Buffer.from(providedHmac, 'hex');
      const expectedBuf = Buffer.from(expectedHmac, 'hex');
      if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
        return { isValid: false, error: 'Invalid token signature.' };
      }
    } catch {
      return { isValid: false, error: 'Signature verification failure.' };
    }

    return { isValid: true, userId };
  }

  public async cleanupOrphanedFiles(maxAgeMs = 5 * 60 * 1000): Promise<{
    removedBinaries: string[];
    removedMetadata: string[];
    purgedExpired: string[];
    cleanedCount: number;
  }> {
    const removedBinaries: string[] = [];
    const removedMetadata: string[] = [];
    const purgedExpired: string[] = [];

    if (!fs.existsSync(this.uploadDir)) {
      return { removedBinaries, removedMetadata, purgedExpired, cleanedCount: 0 };
    }

    const quarantineDir = path.join(this.uploadDir, '.quarantine');
    if (fs.existsSync(quarantineDir)) {
      const qFiles = await fs.promises.readdir(quarantineDir);
      for (const qFile of qFiles) {
        const qPath = path.join(quarantineDir, qFile);
        await fs.promises.unlink(qPath).catch(() => {});
        removedBinaries.push(`.quarantine/${qFile}`);
      }
    }

    const files = await fs.promises.readdir(this.uploadDir);
    const now = Date.now();

    for (const file of files) {
      if (file === '.quarantine') continue;
      const fullPath = path.join(this.uploadDir, file);
      if (!fs.existsSync(fullPath)) continue;
      let stat: fs.Stats;
      try {
        stat = await fs.promises.stat(fullPath);
      } catch {
        continue;
      }
      if (!stat.isFile()) continue;

      if (file.endsWith('.tmp') && now - stat.mtimeMs > maxAgeMs) {
        await fs.promises.unlink(fullPath);
        removedBinaries.push(file);
        continue;
      }

      if (file.endsWith('.meta.json')) {
        const fileId = file.replace('.meta.json', '');
        let record = this.fileRegistry.get(fileId);
        if (!record) {
          try {
            record = this.deserializeRecord(JSON.parse(await fs.promises.readFile(fullPath, 'utf8')));
          } catch {
            // Ignore corrupt json
          }
        }

        // Purge expired or soft-deleted records past maxAgeMs grace
        const isExpired = record?.expiresAt && record.expiresAt.getTime() <= now;
        const isSoftDeletedPastGrace =
          record?.deletedAt && now - record.deletedAt.getTime() > maxAgeMs;
        if (isExpired || isSoftDeletedPastGrace) {
          await this.deleteFile(fileId);
          purgedExpired.push(fileId);
          continue;
        }

        const binaryName = record?.sanitizedName;
        if (binaryName) {
          const binaryPath = this.resolveSafePath(binaryName);
          if (!fs.existsSync(binaryPath)) {
            await fs.promises.unlink(fullPath);
            this.fileRegistry.delete(fileId);
            removedMetadata.push(file);
          }
        }
      }
    }

    return {
      removedBinaries,
      removedMetadata,
      purgedExpired,
      cleanedCount: removedBinaries.length + removedMetadata.length + purgedExpired.length,
    };
  }
}

export const storageService: IStorageService = new LocalStorageService();
