/**
 * Express Application Factory - AGGIORNATO
 * Crea e configura l'app Express senza avviarla
 */

import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { env } from './config/env';
import { logger } from './utils/logger';
import { errorMiddleware, asyncHandler } from './middleware/error.middleware';
import { authMiddleware } from './middleware/auth.middleware';

// Import routes
import authRoutes from './routes/auth.routes';
import patientRoutes from './routes/patient.routes';
import doctorRoutes from './routes/doctor.routes';
import specializationRoutes from './routes/specialization.routes';
import wardRoutes from './routes/ward.routes';
import bedRoutes from './routes/bed.routes';
import admissionRoutes from './routes/admission.routes';
import visitRoutes from './routes/visit.routes';
import { examTypesRouter, examRequestsRouter, patientExamsRouter } from './routes/exam.routes';
import reportRoutes from './routes/report.routes';

/**
 * Crea istanza Express app
 * Registra middleware globali
 */
export function createApp(): Express {
  const app = express();

  // =====================
  // MIDDLEWARE GLOBALI
  // =====================

  // CORS configuration
  app.use(
    cors({
      origin: env.security.corsOrigin,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 3600
    })
  );

  // Body parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ limit: '10mb', extended: true }));

  // Request logging middleware
  app.use((req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    req.transactionId = `tx-${Date.now()}-${Math.random()
      .toString(36)
      .substr(2, 9)}`;

    res.on('finish', () => {
      const duration = Date.now() - start;
      const logLevel = res.statusCode >= 400 ? 'warn' : 'debug';
      logger[logLevel](
        `[${req.transactionId}] ${req.method} ${req.path} ${res.statusCode} - ${duration}ms`
      );
    });

    next();
  });

  // =====================
  // ROUTES
  // =====================

  // Health check endpoint
  app.get('/api/health', asyncHandler(async (req: Request, res: Response) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      environment: env.nodeEnv
    });
  }));

  // Authentication routes
  app.use('/api/auth', authRoutes);

  // Patient management
  app.use('/api/patients', patientRoutes);

  // Doctor & Ward management
  app.use('/api/doctors', doctorRoutes);
  app.use('/api/specializations', specializationRoutes);
  app.use('/api/wards', wardRoutes);

  // Bed management
  app.use('/api/beds', bedRoutes);

  // Admission management (Orchestrates patients + beds)
  app.use('/api/admissions', admissionRoutes);

  // Visit management (Schedules appointments)
  app.use('/api/visits', visitRoutes);

  // Exam management (Prescriptions and results)
  app.use('/api/exam-types', examTypesRouter);
  app.use('/api/exam-requests', examRequestsRouter);
  app.use('/api/patients', patientExamsRouter);

  // Reports & Analytics
  app.use('/api/reports', reportRoutes);

  // TODO: Registrare altre routes quando creati
  // app.use('/api/patients', patientRoutes);
  // app.use('/api/admissions', admissionRoutes);
  // ... etc

  // =====================
  // ERROR HANDLING
  // =====================

  // 404 Not Found
  app.use((req: Request, res: Response) => {
    res.status(404).json({
      error: 'NOT_FOUND',
      message: `Route ${req.path} not found`,
      path: req.path
    });
  });

  // Global error handler (MUST be last middleware)
  app.use(errorMiddleware);

  return app;
}

export default createApp;