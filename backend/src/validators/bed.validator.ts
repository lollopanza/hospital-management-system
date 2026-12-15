/**
 * Bed Validator
 * Joi schemas per validazione bed-related requests
 */

import * as Joi from 'joi';

export const createBedSchema = Joi.object({
  ward_id: Joi.string().required().messages({
    'any.required': 'Ward ID is required'
  }),
  bed_number: Joi.string().max(20).required().messages({
    'any.required': 'Bed number is required',
    'string.max': 'Bed number must be <= 20 characters'
  })
});

export const updateBedStatusSchema = Joi.object({
  status: Joi.string()
    .valid('available', 'maintenance')
    .required()
    .messages({
      'any.required': 'Status is required',
      'any.only': 'Status must be one of: available, maintenance'
    })
});

export const allocateBedSchema = Joi.object({
  ward_id: Joi.string().required().messages({
    'any.required': 'Ward ID is required'
  }),
  patient_id: Joi.string().required().messages({
    'any.required': 'Patient ID is required'
  }),
  admission_id: Joi.string().required().messages({
    'any.required': 'Admission ID is required'
  })
});
