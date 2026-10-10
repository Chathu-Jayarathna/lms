import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Buffer } from 'node:buffer';
import { logger } from '../utils/logger.js';
import { ApiError } from '../utils/apiError.js';

export interface StoredFileRecord {
  fileId: string;
  originalName: string;
  sanitizedName: string;
  mimeType: string;
  sizeBytes: number;
  uploaderId: string;
  courseId?: string;
  downloadUrl: string;
  createdAt: Date;
}

export interface IStorageService {
  validateFile(originalName: string, mimeType: string, sizeBytes: number): { isValid: boolean; error?: string };
  saveFile(
    fileBuffer: Buffer,
    originalName: string,
    mimeType: string,
    context: { uploaderId: string; courseId?: string }
  ): Promise<StoredFileRecord>;
  getFile(fileId: string): Promise<{ buffer: Buffer; metadata: StoredFileRecord } | null>;
  deleteFile(fileId: string): Promise<boolean>;
}

export class LocalStorageService implements IStorageService {
  private uploadDir: string;
  // Metadata registry mapping fileId -> StoredFileRecord
  private fileRegistry: Map<string, StoredFileRecord> = new Map();

  // Maximum allowed size: 25 MB
  public readonly MAX_FILE_SIZE = 25 * 1024 * 1024;

  // Explicitly forbidden dangerous executable extensions
  private readonly FORBIDDEN_EXTENSIONS = new Set([
    '.exe', '.dll', '.bat', '.cmd', '.sh', '.bash', '.bin',
    '.php', '.phtml', '.php3', '.php4', '.php5', '.phps',
    '.pl', '.cgi', '.py', '.js', '.mjs', '.cjs', '.vbs',
    '.ps1', '.scr', '.jar', '.apk', '.com', '.msi', '.jsp',
    '.asp', '.aspx', '.hta', '.wsf',
  ]);

  // Whitelisted MIME types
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
    'image/webp',
    'image/svg+xml',
    // Archives & Resources
    'application/zip',
    'application/x-zip-compressed',
  ]);

  constructor(customUploadDir?: string) {
    this.uploadDir = customUploadDir || path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(this.uploadDir)) {
      try {
        fs.mkdirSync(this.uploadDir, { recursive: true });
      } catch (err) {
        logger.warn('Could not create upload directory', { error: String(err) });
      }
    }
  }

  public validateFile(originalName: string, mimeType: string, sizeBytes: number): { isValid: boolean; error?: string } {
    if (sizeBytes > this.MAX_FILE_SIZE) {
      return {
        isValid: false,
        error: `File size exceeds the maximum permitted limit of 25 MB (${(sizeBytes / (1024 * 1024)).toFixed(2)} MB uploaded).`,
      };
    }

    const ext = path.extname(originalName).toLowerCase();

    if (this.FORBIDDEN_EXTENSIONS.has(ext)) {
      return {
        isValid: false,
        error: `Executable file type (${ext}) is strictly prohibited for security reasons.`,
      };
    }

    if (!this.ALLOWED_MIME_TYPES.has(mimeType)) {
      return {
        isValid: false,
        error: `MIME type '${mimeType}' is not supported. Supported formats include PDF, Word, PowerPoint, Excel, CSV, text, images, MP4/MP3 media, and ZIP archives.`,
      };
    }

    return { isValid: true };
  }

  public async saveFile(
    fileBuffer: Buffer,
    originalName: string,
    mimeType: string,
    context: { uploaderId: string; courseId?: string }
  ): Promise<StoredFileRecord> {
    const validation = this.validateFile(originalName, mimeType, fileBuffer.length);
    if (!validation.isValid) {
      throw ApiError.badRequest(validation.error || 'Invalid file uploaded');
    }

    const fileId = crypto.randomUUID();
    const ext = path.extname(originalName).toLowerCase();
    // Safe storage name: pure UUID with sanitized extension, never user-provided filename
    const sanitizedFileName = `${fileId}${ext}`;
    const targetPath = path.join(this.uploadDir, sanitizedFileName);

    await fs.promises.writeFile(targetPath, fileBuffer);

    const record: StoredFileRecord = {
      fileId,
      originalName: path.basename(originalName),
      sanitizedName: sanitizedFileName,
      mimeType,
      sizeBytes: fileBuffer.length,
      uploaderId: context.uploaderId,
      courseId: context.courseId,
      downloadUrl: `/api/v1/uploads/files/${fileId}/download`,
      createdAt: new Date(),
    };

    this.fileRegistry.set(fileId, record);

    logger.info('File saved successfully', {
      fileId,
      uploaderId: context.uploaderId,
      courseId: context.courseId,
      sizeBytes: fileBuffer.length,
    });

    return record;
  }

  public async getFile(fileId: string): Promise<{ buffer: Buffer; metadata: StoredFileRecord } | null> {
    const metadata = this.fileRegistry.get(fileId);
    if (!metadata) {
      return null;
    }

    const filePath = path.join(this.uploadDir, metadata.sanitizedName);
    if (!fs.existsSync(filePath)) {
      return null;
    }

    const buffer = await fs.promises.readFile(filePath);
    return { buffer, metadata };
  }

  public async deleteFile(fileId: string): Promise<boolean> {
    const metadata = this.fileRegistry.get(fileId);
    if (!metadata) {
      return false;
    }

    const filePath = path.join(this.uploadDir, metadata.sanitizedName);
    if (fs.existsSync(filePath)) {
      await fs.promises.unlink(filePath);
    }

    this.fileRegistry.delete(fileId);
    return true;
  }
}

// Global replaceable storage service singleton
export const storageService: IStorageService = new LocalStorageService();
