import * as Joi from 'joi';
import { VisitStatus, VisitOutcome } from '../models/visit.model';

export const scheduleVisitSchema = Joi.object({
  patientId: Joi.number().integer().positive().required().messages({
    'number.base': 'Patient ID must be a number',
    'number.positive': 'Patient ID must be positive',
    'any.required': 'Patient ID is required'
  }),
  doctorId: Joi.number().integer().positive().required().messages({
    'number.base': 'Doctor ID must be a number',
    'number.positive': 'Doctor ID must be positive',
    'any.required': 'Doctor ID is required'
  }),
  visitDate: Joi.date().iso().required().messages({
    'date.base': 'Visit date must be a valid ISO date (YYYY-MM-DD)',
    'any.required': 'Visit date is required'
  }),
  visitTime: Joi.string()
    .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .required()
    .messages({
      'string.pattern.base': 'Visit time must be in HH:MM format',
      'any.required': 'Visit time is required'
    }),
  reason: Joi.string().min(5).max(500).required().messages({
    'string.empty': 'Visit reason is required',
    'string.min': 'Visit reason must be at least 5 characters',
    'string.max': 'Visit reason must not exceed 500 characters',
    'any.required': 'Visit reason is required'
  })
});

export const recordOutcomeSchema = Joi.object({
  diagnosis: Joi.string().min(5).max(500).required().messages({
    'string.empty': 'Diagnosis is required',
    'string.min': 'Diagnosis must be at least 5 characters',
    'string.max': 'Diagnosis must not exceed 500 characters',
    'any.required': 'Diagnosis is required'
  }),
  treatment: Joi.string().min(5).max(500).required().messages({
    'string.empty': 'Treatment is required',
    'string.min': 'Treatment must be at least 5 characters',
    'string.max': 'Treatment must not exceed 500 characters',
    'any.required': 'Treatment is required'
  }),
  notes: Joi.string().max(1000).optional().messages({
    'string.max': 'Notes must not exceed 1000 characters'
  }),
  outcome: Joi.string()
    .valid(...Object.values(VisitOutcome))
    .required()
    .messages({
      'any.only': `Outcome must be one of: ${Object.values(VisitOutcome).join(', ')}`,
      'any.required': 'Outcome is required'
    })
});

export const queryVisitsSchema = Joi.object({
  visitDate: Joi.date().iso().optional().messages({
    'date.base': 'Visit date must be a valid ISO date (YYYY-MM-DD)'
  }),
  doctorId: Joi.number().integer().positive().optional().messages({
    'number.base': 'Doctor ID must be a number',
    'number.positive': 'Doctor ID must be positive'
  }),
  patientId: Joi.number().integer().positive().optional().messages({
    'number.base': 'Patient ID must be a number',
    'number.positive': 'Patient ID must be positive'
  }),
  status: Joi.string()
    .valid(...Object.values(VisitStatus))
    .optional()
    .messages({
      'any.only': `Status must be one of: ${Object.values(VisitStatus).join(', ')}`
    }),
  page: Joi.number().integer().positive().default(1).messages({
    'number.base': 'Page must be a number',
    'number.positive': 'Page must be positive'
  }),
  limit: Joi.number().integer().positive().min(1).max(100).default(10).messages({
    'number.base': 'Limit must be a number',
    'number.positive': 'Limit must be positive',
    'number.min': 'Limit must be at least 1',
    'number.max': 'Limit must not exceed 100'
  })
});

export const cancelVisitSchema = Joi.object({
  reason: Joi.string().max(500).optional().messages({
    'string.max': 'Cancellation reason must not exceed 500 characters'
  })
});
