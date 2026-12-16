import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, URL } from 'url';
import { env } from './config/env.js';
import { authRouter } from './routes/authRoutes.js';
import { adminRouter } from './routes/adminRoutes.js';
import { programmeRouter } from './routes/programmeRoutes.js';
import { learningPathRouter } from './routes/learningPathRoutes.js';
import { courseRouter } from './routes/courseRoutes.js';
import { instructorRouter } from './routes/instructorRoutes.js';
import { studentRouter } from './routes/studentRoutes.js';
import { moduleRouter } from './routes/moduleRoutes.js';
import { lessonRouter } from './routes/lessonRoutes.js';
import { uploadRouter } from './routes/uploadRoutes.js';
import { quizRouter } from './routes/quizRoutes.js';
import { attemptRouter } from './routes/attemptRoutes.js';
import { progressRouter } from './routes/progressRoutes.js';
import { aiRouter } from './routes/aiRoutes.js';
import { notificationRouter } from './routes/notificationRoutes.js';
import { webhookRouter } from './routes/webhookRoutes.js';
import { competencyRouter } from './routes/competencyRoutes.js';
import { certificateRouter } from './routes/certificateRoutes.js';
import { searchRouter } from './routes/searchRoutes.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { generalRateLimiter } from './middlewares/rateLimiter.js';
import { createCsrfOriginProtection } from './middlewares/csrfOriginProtection.js';
import { requestCorrelation } from './middlewares/requestCorrelation.js';
import { checkDatabaseConnection } from './lib/prisma.js';
import { ApiResponse } from './utils/apiResponse.js';
import { ApiError } from './utils/apiError.js';

export const app = express();

// Trust first reverse-proxy hop (Cloudflare Tunnel, Nginx, ALB) for accurate client IP & HTTPS detection
app.set('trust proxy', 1);
app.set('etag', 'weak');

// Request correlation and latency tracking (sets X-Request-ID)
app.use(requestCorrelation);

// Security headers with helmet (upgrade-insecure-requests disabled on plain local HTTP; active over HTTPS)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'frame-src': ["'self'", 'https://www.youtube-nocookie.com', 'https://www.youtube.com', 'https://player.vimeo.com'],
        'media-src': ["'self'", 'https:', 'blob:'],
        'upgrade-insecure-requests': null,
      },
    },
  })
);

// Cross-Origin Resource Sharing with explicit origin whitelist + safe same-host origin matching (for Cloudflare Tunnel)
const allowedOrigins = [
  ...env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean),
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  `http://localhost:${env.PORT}`,
  `http://127.0.0.1:${env.PORT}`,
];

app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    const forwardedHost = req.headers['x-forwarded-host'];
    const candidateHosts = [
      req.headers.host,
      ...(Array.isArray(forwardedHost) ? forwardedHost : forwardedHost ? forwardedHost.split(',') : []),
    ]
      .map((h) => h?.trim())
      .filter((h): h is string => Boolean(h));

    let isSameHostOrigin = false;
    if (origin && candidateHosts.length > 0) {
      try {
        const originHost = new URL(origin).host;
        isSameHostOrigin = candidateHosts.includes(originHost);
      } catch {
        isSameHostOrigin = false;
      }
    }

    if (!origin || allowedOrigins.includes(origin) || isSameHostOrigin) {
      callback(null, {
        origin: true,
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'Range'],
      });
    } else {
      callback(ApiError.forbidden('Cross-origin request blocked by CORS policy.', 'CORS_ORIGIN_BLOCKED'));
    }
  })
);

// Standard JSON parser (preserving rawBody for webhook HMAC verification), bounded URL-encoded parser, and cookie parser
app.use(
  express.json({
    limit: '5mb',
    verify: (req, _res, buf) => {
      (req as any).rawBody = buf.toString('utf8');
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());
app.use(createCsrfOriginProtection(allowedOrigins));

// Apply general rate limiting across API routes
app.use('/api', generalRateLimiter);

// -------------------------------------------------------------
// Route Registration
// -------------------------------------------------------------

// Authentication & Session Endpoints
app.use('/api/auth', authRouter);
app.use('/api/v1/auth', authRouter);

// Administrative Routes
app.use('/api/admin', adminRouter);
app.use('/api/v1/admin', adminRouter);

// Training Programmes & Learning Paths Endpoints
app.use('/api/programmes', programmeRouter);
app.use('/api/v1/programmes', programmeRouter);
app.use('/api/learning-paths', learningPathRouter);
app.use('/api/v1/learning-paths', learningPathRouter);

// Course Catalogue, Curriculum & Enrollment Endpoints
app.use('/api/courses', courseRouter);
app.use('/api/v1/courses', courseRouter);

// Instructor-specific Endpoints
app.use('/api/instructor', instructorRouter);
app.use('/api/v1/instructor', instructorRouter);

// Student-specific Endpoints
app.use('/api/student', studentRouter);
app.use('/api/v1/student', studentRouter);
app.use('/api/students', studentRouter);
app.use('/api/v1/students', studentRouter);

// Course Modules Endpoints
app.use('/api/modules', moduleRouter);
app.use('/api/v1/modules', moduleRouter);

// Lesson Learning Materials Endpoints
app.use('/api/lessons', lessonRouter);
app.use('/api/v1/lessons', lessonRouter);

// Secure Learning Material Upload & Download Endpoints
app.use('/api/uploads', uploadRouter);
app.use('/api/v1/uploads', uploadRouter);

// Quiz & Assessment Endpoints
app.use('/api/quizzes', quizRouter);
app.use('/api/v1/quizzes', quizRouter);

// Student Quiz Attempt Drafts & Submissions
app.use('/api/attempts', attemptRouter);
app.use('/api/v1/attempts', attemptRouter);

// Student Progress & Employability Analytics Endpoints
app.use('/api/progress', progressRouter);
app.use('/api/v1/progress', progressRouter);

// AI-Assisted Academic Support Endpoints
app.use('/api/ai', aiRouter);
app.use('/api/v1/ai', aiRouter);

// Universal Notifications Endpoints
app.use('/api/notifications', notificationRouter);
app.use('/api/v1/notifications', notificationRouter);

// Employability Competency & Skills Development Endpoints
app.use('/api/competencies', competencyRouter);
app.use('/api/v1/competencies', competencyRouter);

// Certificates & Verified Learning Achievements Endpoints
app.use('/api/certificates', certificateRouter);
app.use('/api/v1/certificates', certificateRouter);

// Inbound Third-Party Webhook Endpoints (Signature-verified)
app.use('/api/webhooks', webhookRouter);
app.use('/api/v1/webhooks', webhookRouter);

// Global AI-Powered Search & Autocomplete Endpoints
app.use('/api/search', searchRouter);
app.use('/api/v1/search', searchRouter);

// -------------------------------------------------------------
// Health, Liveness & Readiness Endpoints
// -------------------------------------------------------------

// Liveness probe: returns HTTP 200 if the process is up and responding
app.get(['/health/live', '/api/health/live', '/api/v1/health/live'], (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'alive',
      service: 'tgl-lms-backend',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    },
  });
});

// Readiness probe: returns HTTP 200 if primary database dependency is connected; HTTP 503 if disconnected
app.get(['/health/ready', '/api/health/ready', '/api/v1/health/ready'], async (_req: Request, res: Response) => {
  const dbHealth = await checkDatabaseConnection();
  if (!dbHealth.isConnected) {
    return res.status(503).json({
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Primary database service is disconnected. Service is not ready to accept traffic.',
      },
      data: {
        status: 'unready',
        service: 'tgl-lms-backend',
        timestamp: new Date().toISOString(),
        database: { connected: false, error: dbHealth.error },
      },
    });
  }

  return res.status(200).json({
    success: true,
    data: {
      status: 'ready',
      service: 'tgl-lms-backend',
      timestamp: new Date().toISOString(),
      database: { connected: true, latencyMs: dbHealth.latencyMs },
    },
  });
});

// General Health Check (Docker, load balancers, and versioned REST API)
const healthHandler = async (_req: Request, res: Response) => {
  const dbHealth = await checkDatabaseConnection();

  ApiResponse.success(res, {
    status: dbHealth.isConnected ? 'healthy' : 'degraded',
    service: 'tgl-lms-backend',
    environment: env.NODE_ENV,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    database: {
      connected: dbHealth.isConnected,
      ...(dbHealth.latencyMs !== undefined && { latencyMs: dbHealth.latencyMs }),
    },
  });
};

app.get('/health', healthHandler);
app.get('/api/health', healthHandler);
app.get('/api/v1/health', healthHandler);

// Static Frontend Bundle Serving (single-origin local & Cloudflare Tunnel deployment)
const __appFilename = fileURLToPath(import.meta.url);
const __appDirname = path.dirname(__appFilename);
const frontendDistDir = path.resolve(__appDirname, '../../frontend/dist');
const frontendIndexHtml = path.join(frontendDistDir, 'index.html');
const shouldServeFrontend =
  env.SERVE_FRONTEND && env.NODE_ENV !== 'test' && fs.existsSync(frontendIndexHtml);

if (shouldServeFrontend) {
  app.use(express.static(frontendDistDir));
  // SPA fallback for client-side React Router routes (exclude /api/* and /health*)
  app.get(/^\/(?!api(?:\/|$)|health(?:\/|$)).*/, (_req: Request, res: Response) => {
    res.sendFile(frontendIndexHtml);
  });
} else {
  // Root welcome endpoint when running API-only mode
  app.get('/', (_req: Request, res: Response) => {
    ApiResponse.success(res, {
      name: 'TGL AI-Powered LMS REST API',
      version: '1.0.0',
      documentation: '/api/v1/docs',
      healthCheck: '/api/v1/health',
    });
  });
}

// 404 Not Found Handler
app.use((_req: Request, res: Response) => {
  ApiResponse.error(res, 'NOT_FOUND', 'The requested API route was not found on this server.', 404);
});

// Centralized Error Handling Middleware
app.use(errorHandler);
