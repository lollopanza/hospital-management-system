import * as Joi from 'joi';
import { ResultInterpretation } from '../models/exam-result.model';

export const createExamTypeSchema = Joi.object({
  name: Joi.string().trim().min(2).max(255).required(),
  description: Joi.string().trim().max(500).allow('').optional(),
  cost: Joi.number().min(0).precision(2).required(),
  executionTimeMinutes: Joi.number().integer().positive().required(),
  referenceValuesMin: Joi.string().trim().max(100).allow('').optional(),
  referenceValuesMax: Joi.string().trim().max(100).allow('').optional(),
  unit: Joi.string().trim().max(50).allow('').optional(),
  normalRange: Joi.string().trim().max(100).allow('').optional()
});

export const prescribeExamSchema = Joi.object({
  patientId: Joi.number().integer().positive().required().messages({
    'number.base': 'Patient ID must be a number',
    'number.positive': 'Patient ID must be positive',
    'any.required': 'Patient ID is required'
  }),
  examTypeId: Joi.number().integer().positive().required().messages({
    'number.base': 'Exam type ID must be a number',
    'number.positive': 'Exam type ID must be positive',
    'any.required': 'Exam type ID is required'
  }),
  requestedBy: Joi.number().integer().positive().required().messages({
    'number.base': 'Doctor ID must be a number',
    'number.positive': 'Doctor ID must be positive',
    'any.required': 'Doctor ID is required'
  }),
  notes: Joi.string().max(500).optional().messages({
    'string.max': 'Notes must not exceed 500 characters'
  })
});

export const recordResultSchema = Joi.object({
  value: Joi.string().min(1).max(1000).when('items', {
    is: Joi.array().min(1),
    then: Joi.optional(),
    otherwise: Joi.required()
  }).messages({
    'string.empty': 'Result value is required',
    'string.max': 'Result value must not exceed 1000 characters',
    'any.required': 'Result value is required'
  }),
  interpretation: Joi.string()
    .valid(...Object.values(ResultInterpretation))
    .required()
    .messages({
      'any.only': `Interpretation must be one of: ${Object.values(ResultInterpretation).join(', ')}`,
      'any.required': 'Interpretation is required'
    }),
  notes: Joi.string().max(500).optional().messages({
    'string.max': 'Notes must not exceed 500 characters'
  }),
  items: Joi.array().min(1).items(Joi.object({
    analyteCode: Joi.string().trim().max(100).optional(),
    analyteName: Joi.string().trim().max(255).required(),
    numericValue: Joi.number().optional(),
    textValue: Joi.string().max(1000).optional(),
    unit: Joi.string().trim().max(50).optional(),
    referenceMin: Joi.string().trim().max(100).allow('').optional(),
    referenceMax: Joi.string().trim().max(100).allow('').optional(),
    referenceText: Joi.string().max(255).optional(),
    interpretation: Joi.string().valid(...Object.values(ResultInterpretation)).optional(),
    notes: Joi.string().max(1000).optional()
  }).or('numericValue', 'textValue')).optional()
});

export const cancelExamSchema = Joi.object({
  reason: Joi.string().max(500).optional().messages({
    'string.max': 'Cancellation reason must not exceed 500 characters'
  })
});

export const queryExamsSchema = Joi.object({
  patientId: Joi.number().integer().positive().optional().messages({
    'number.base': 'Patient ID must be a number',
    'number.positive': 'Patient ID must be positive'
  }),
  status: Joi.string()
    .valid('pending', 'in_progress', 'completed', 'cancelled')
    .optional()
    .messages({
      'any.only': 'Status must be one of: pending, in_progress, completed, cancelled'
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
