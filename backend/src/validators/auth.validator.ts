/**
 * Authentication Validation Schemas
 * Joi schemas per validazione input
 */

import * as Joi from 'joi';

/**
 * Schema per login
 * Richiede: email, password
 */
export const loginSchema = Joi.object({
  email: Joi.string()
    .email()
    .required()
    .messages({
      'string.email': 'Invalid email format',
      'any.required': 'Email is required'
    }),

  password: Joi.string()
    .min(1)
    .required()
    .messages({
      'string.min': 'Password is required',
      'any.required': 'Password is required'
    })
});

/**
 * Schema per refresh token
 */
export const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string()
    .required()
    .messages({
      'any.required': 'Refresh token is required'
    })
});

/**
 * Schema per signup utente (public self-registration)
 * Richiede il role scelto dall'utente in fase di registrazione.
 * Per sicurezza non permette la creazione pubblica di account admin.
 */
export const signupSchema = Joi.object({
  email: Joi.string()
    .email()
    .required()
    .messages({
      'string.email': 'Invalid email format',
      'any.required': 'Email is required'
    }),

  name: Joi.string()
    .min(2)
    .max(100)
    .required()
    .messages({
      'string.min': 'Name must be at least 2 characters',
      'string.max': 'Name must be at most 100 characters',
      'any.required': 'Name is required'
    }),

  surname: Joi.string()
    .min(2)
    .max(100)
    .required()
    .messages({
      'string.min': 'Surname must be at least 2 characters',
      'string.max': 'Surname must be at most 100 characters',
      'any.required': 'Surname is required'
    }),

  password: Joi.string()
    .min(8)
    .required()
    .messages({
      'string.min': 'Password must be at least 8 characters',
      'any.required': 'Password is required'
    }),

  role: Joi.string()
    .valid('director', 'head_doctor', 'doctor', 'nurse', 'receptionist')
    .required()
    .messages({
      'any.only': 'Invalid role selected',
      'any.required': 'Role is required'
    }),

  phone: Joi.when('role', {
    is: Joi.valid('doctor', 'head_doctor'),
    then: Joi.string().pattern(/^[0-9+\- ]{7,20}$/).required(),
    otherwise: Joi.forbidden()
  }),

  licenseNumber: Joi.when('role', {
    is: Joi.valid('doctor', 'head_doctor'),
    then: Joi.string().trim().min(3).max(100).required(),
    otherwise: Joi.forbidden()
  }),

  specializationId: Joi.when('role', {
    is: Joi.valid('doctor', 'head_doctor'),
    then: Joi.number().integer().positive().required(),
    otherwise: Joi.forbidden()
  })
});

/**
 * Schema per registrazione utente
 */
export const registerSchema = Joi.object({
  email: Joi.string()
    .email()
    .required()
    .messages({
      'string.email': 'Invalid email format',
      'any.required': 'Email is required'
    }),

  name: Joi.string()
    .min(2)
    .max(100)
    .required()
    .messages({
      'string.min': 'Name must be at least 2 characters',
      'string.max': 'Name must be at most 100 characters',
      'any.required': 'Name is required'
    }),

  surname: Joi.string()
    .min(2)
    .max(100)
    .required()
    .messages({
      'string.min': 'Surname must be at least 2 characters',
      'string.max': 'Surname must be at most 100 characters',
      'any.required': 'Surname is required'
    }),

  password: Joi.string()
    .min(8)
    .required()
    .messages({
      'string.min': 'Password must be at least 8 characters',
      'any.required': 'Password is required'
    }),

  role: Joi.string()
    .valid('admin', 'director', 'head_doctor', 'doctor', 'nurse', 'receptionist')
    .required()
    .messages({
      'any.required': 'Role is required'
    })
});

/**
 * Schema per change password
 */
export const changePasswordSchema = Joi.object({
  currentPassword: Joi.string()
    .required()
    .messages({
      'any.required': 'Current password is required'
    }),

  newPassword: Joi.string()
    .min(8)
    .required()
    .messages({
      'string.min': 'New password must be at least 8 characters',
      'any.required': 'New password is required'
    })
});

/**
 * Schema per reset password (admin)
 */
export const resetPasswordSchema = Joi.object({
  userId: Joi.number()
    .required()
    .messages({
      'any.required': 'User ID is required'
    }),

  temporaryPassword: Joi.string()
    .min(8)
    .required()
    .messages({
      'string.min': 'Temporary password must be at least 8 characters',
      'any.required': 'Temporary password is required'
    })
});
