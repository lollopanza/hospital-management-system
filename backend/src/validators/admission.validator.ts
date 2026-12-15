/**
 * Admission Validator
 * Joi schemas per validazione admission-related requests
 */

import * as Joi from 'joi';

export const admitPatientSchema = Joi.object({
  patient_id: Joi.string().required().messages({
    'any.required': 'Patient ID is required'
  }),
  doctor_id: Joi.string().required().messages({
    'any.required': 'Doctor ID is required'
  }),
  ward_id: Joi.string().required().messages({
    'any.required': 'Ward ID is required'
  }),
  reason: Joi.string().max(500).required().messages({
    'any.required': 'Reason for admission is required',
    'string.max': 'Reason must be <= 500 characters'
  }),
  diagnosis: Joi.string().max(500).optional().allow(null),
  notes: Joi.string().max(1000).optional().allow(null)
});

export const dischargePatientSchema = Joi.object({
  outcome: Joi.string()
    .valid('discharged_home', 'transferred_facility', 'deceased')
    .required()
    .messages({
      'any.required': 'Discharge outcome is required',
      'any.only': 'Outcome must be one of: discharged_home, transferred_facility, deceased'
    }),
  notes: Joi.string().max(1000).optional().allow(null),
  discharge_date: Joi.date().optional().allow(null)
});

export const transferPatientSchema = Joi.object({
  new_ward_id: Joi.string().required().messages({
    'any.required': 'Target ward ID is required'
  }),
  force: Joi.boolean().default(false),
  reason: Joi.when('force', {
    is: true,
    then: Joi.string().trim().min(3).max(500).required(),
    otherwise: Joi.string().trim().max(500).optional().allow(null, '')
  })
});

export const queryAdmissionsSchema = Joi.object({
  ward_id: Joi.string().optional(),
  doctor_id: Joi.string().optional(),
  patient_id: Joi.string().optional(),
  status: Joi.string()
    .valid('active', 'transferred', 'discharged', 'deceased')
    .optional(),
  active_only: Joi.boolean().optional(),
  page: Joi.number().integer().min(1).optional(),
  limit: Joi.number().integer().min(1).max(100).optional()
});
