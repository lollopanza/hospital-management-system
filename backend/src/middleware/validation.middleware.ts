/**
 * Validation middleware
 * Valida request body/params/query contro uno schema Joi
 */

import { Request, Response, NextFunction } from 'express';
import * as Joi from 'joi';
import { logger } from '../utils/logger';

export function validate(
  schema: Joi.Schema,
  property: 'body' | 'params' | 'query' = 'body'
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      allowUnknown: false,
      stripUnknown: true
    });

    if (error) {
      const details = error.details.map((detail) => detail.message);
      logger.warn(
        `Validation failed for ${property} on ${req.method} ${req.originalUrl}: ${details.join(', ')}`
      );
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details
      });
      return;
    }

    req[property] = value as any;
    next();
  };
}
