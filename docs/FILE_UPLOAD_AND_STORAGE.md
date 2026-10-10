# File Upload and Storage Architecture

This document describes the file storage architecture, security boundaries, and upload constraints for learning materials in the TGL AI-Powered LMS.

---

## 1. Architectural Overview

File storage is decoupled from the underlying storage infrastructure via a replaceable service interface:
```typescript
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
```

The system uses `LocalStorageService` for local development and test environments, and can seamlessly swap to AWS S3, Google Cloud Storage, or Azure Blob Storage by providing an alternative `IStorageService` implementation without modifying route handlers or controllers.

---

## 2. Security Boundaries & Protection Rules

1. **Isolation from User Filenames**:
   - Uploaded files are never stored on disk using user-supplied filenames.
   - Every file is assigned a collision-resistant UUIDv4 identifier (`fileId`).
   - The filesystem storage name is strictly `<fileId><sanitized_ext>`.
2. **Path Obfuscation**:
   - Private filesystem paths (`/uploads/...`, `D:\...`) are never exposed in API responses or HTTP headers.
   - Clients interact exclusively with opaque download endpoints: `GET /api/v1/uploads/files/:fileId/download`.
3. **Executable Prevention**:
   - Executable extensions are rejected unconditionally regardless of reported MIME type.
   - Forbidden extensions include: `.exe`, `.dll`, `.bat`, `.cmd`, `.sh`, `.bash`, `.bin`, `.php`, `.phtml`, `.pl`, `.cgi`, `.py`, `.js`, `.mjs`, `.cjs`, `.vbs`, `.ps1`, `.scr`, `.jar`, `.apk`, `.com`, `.msi`, `.jsp`, `.asp`, `.aspx`, `.hta`, `.wsf`.
4. **Access Control & Course Enrollment Enforcement**:
   - Files associated with a course (`courseId`) require authenticated access.
   - Instructors can access files for courses they author.
   - Administrators possess global access.
   - Students **must be actively enrolled** in the course. Non-enrolled students are rejected with `403 Forbidden` (`ENROLLMENT_REQUIRED`).
5. **Safe Response Headers**:
   - Download responses enforce `X-Content-Type-Options: nosniff`.
   - Content is served with `Content-Disposition: attachment; filename="..."` to prevent inline browser execution of untrusted scripts.

---

## 3. Supported Upload Limitations

| Parameter | Constraint | Rationale |
| :--- | :--- | :--- |
| **Max File Size** | `25 MB` (26,214,400 bytes) | Prevents denial-of-service and storage exhaustion. |
| **Multipart Form Field** | `file` | Standardized key for single-file uploads. |
| **Upload Role** | `INSTRUCTOR`, `ADMIN` | Prevents unauthorized file ingestion by students or anonymous callers. |

### Supported MIME Types & Extensions

| Category | Permitted MIME Types | Supported Extensions |
| :--- | :--- | :--- |
| **Documents** | `application/pdf`, `application/msword`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`, `application/vnd.ms-powerpoint`, `application/vnd.openxmlformats-officedocument.presentationml.presentation`, `application/vnd.ms-excel`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `text/plain`, `text/markdown`, `text/csv` | `.pdf`, `.doc`, `.docx`, `.ppt`, `.pptx`, `.xls`, `.xlsx`, `.txt`, `.md`, `.csv` |
| **Media & Audio** | `video/mp4`, `video/webm`, `audio/mpeg`, `audio/wav`, `audio/webm` | `.mp4`, `.webm`, `.mp3`, `.wav` |
| **Images** | `image/png`, `image/jpeg`, `image/webp`, `image/svg+xml` | `.png`, `.jpg`, `.jpeg`, `.webp`, `.svg` |
| **Archives** | `application/zip`, `application/x-zip-compressed` | `.zip` |

Any file not matching the above whitelist is rejected with `400 Bad Request`.
