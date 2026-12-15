/**
 * Custom error types per diverse situazioni
 * Facilita error handling uniformato
 */

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(
    statusCode: number,
    message: string,
    code: string = 'INTERNAL_ERROR'
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

// 400 - Errori validazione/business logic
export class ValidationError extends AppError {
  constructor(message: string, code: string = 'VALIDATION_ERROR') {
    super(400, message, code);
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
}

// 401 - Autenticazione fallita
export class AuthenticationError extends AppError {
  constructor(message: string = 'Invalid credentials', code: string = 'AUTH_ERROR') {
    super(401, message, code);
    Object.setPrototypeOf(this, AuthenticationError.prototype);
  }
}

// 403 - Autorizzazione fallita
export class AuthorizationError extends AppError {
  constructor(message: string = 'Insufficient permissions', code: string = 'FORBIDDEN') {
    super(403, message, code);
    Object.setPrototypeOf(this, AuthorizationError.prototype);
  }
}

// 404 - Risorsa non trovata
export class NotFoundError extends AppError {
  constructor(resource: string, identifier?: string) {
    const message = identifier
      ? `${resource} with ID ${identifier} not found`
      : `${resource} not found`;
    super(404, message, 'NOT_FOUND');
    Object.setPrototypeOf(this, NotFoundError.prototype);
  }
}

// 409 - Conflitto (e.g., duplicate)
export class ConflictError extends AppError {
  constructor(message: string, code: string = 'CONFLICT') {
    super(409, message, code);
    Object.setPrototypeOf(this, ConflictError.prototype);
  }
}

// 422 - Entità non processabile
export class UnprocessableError extends AppError {
  constructor(message: string, code: string = 'UNPROCESSABLE') {
    super(422, message, code);
    Object.setPrototypeOf(this, UnprocessableError.prototype);
  }
}

// 500 - Errore server
export class InternalServerError extends AppError {
  constructor(message: string = 'Internal server error', code: string = 'INTERNAL_ERROR') {
    super(500, message, code);
    Object.setPrototypeOf(this, InternalServerError.prototype);
  }
}

/**
 * Type guard per AppError
 */
export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}