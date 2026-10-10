import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { authRouter } from './routes/authRoutes.js';
import { adminRouter } from './routes/adminRoutes.js';
import { programmeRouter } from './routes/programmeRoutes.js';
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
import { errorHandler } from './middlewares/errorHandler.js';
import { generalRateLimiter } from './middlewares/rateLimiter.js';
import { checkDatabaseConnection } from './lib/prisma.js';
import { ApiResponse } from './utils/apiResponse.js';

export const app = express();

// Security headers with helmet
app.use(helmet());

// Cross-Origin Resource Sharing with explicit origin whitelist
const allowedOrigins = [
  env.CORS_ORIGIN,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS blocked request from unauthorized origin: ${origin}`));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Standard JSON parser and cookie parser
app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());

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

// Training Programmes Endpoints
app.use('/api/programmes', programmeRouter);
app.use('/api/v1/programmes', programmeRouter);

// Course Catalogue, Curriculum & Enrollment Endpoints
app.use('/api/courses', courseRouter);
app.use('/api/v1/courses', courseRouter);

// Instructor-specific Endpoints
app.use('/api/instructor', instructorRouter);
app.use('/api/v1/instructor', instructorRouter);

// Student-specific Endpoints
app.use('/api/student', studentRouter);
app.use('/api/v1/student', studentRouter);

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

// Health Check Endpoint (Versioned REST API)
app.get('/api/v1/health', async (_req: Request, res: Response) => {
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
});

// Root welcome endpoint
app.get('/', (_req: Request, res: Response) => {
  ApiResponse.success(res, {
    name: 'TGL AI-Powered LMS REST API',
    version: '1.0.0',
    documentation: '/api/v1/docs',
    healthCheck: '/api/v1/health',
  });
});

// 404 Not Found Handler
app.use((_req: Request, res: Response) => {
  ApiResponse.error(res, 'NOT_FOUND', 'The requested API route was not found on this server.', 404);
});

// Centralized Error Handling Middleware
app.use(errorHandler);
