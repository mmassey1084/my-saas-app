/**
 * Request Validation Middleware
 * Validates incoming request data using Joi-like validation
 */

import { Request, Response, NextFunction } from 'express';

// Validation rule types
type ValidationRule = 
  | { type: 'string'; min?: number; max?: number; email?: boolean; required?: boolean }
  | { type: 'number'; min?: number; max?: number; integer?: boolean; required?: boolean }
  | { type: 'boolean'; required?: boolean }
  | { type: 'array'; min?: number; max?: number; items?: ValidationRule; required?: boolean }
  | { type: 'object'; schema?: ValidationSchema; required?: boolean }
  | { type: 'enum'; values: string[]; required?: boolean }
  | { type: 'uuid'; required?: boolean }
  | { type: 'regex'; pattern: RegExp; required?: boolean };

// Validation schema
export interface ValidationSchema {
  [field: string]: ValidationRule;
}

// Validation error
export interface ValidationError {
  field: string;
  message: string;
  value?: unknown;
}

// Validate a single value against a rule
function validateValue(
  value: unknown,
  field: string,
  rule: ValidationRule
): ValidationError | null {
  // Check required
  if (rule.required && (value === undefined || value === null || value === '')) {
    return { field, message: `${field} is required`, value };
  }

  // Skip validation if not required and value is empty
  if (!rule.required && (value === undefined || value === null || value === '')) {
    return null;
  }

  switch (rule.type) {
    case 'string':
      if (typeof value !== 'string') {
        return { field, message: `${field} must be a string`, value };
      }
      if (rule.min !== undefined && value.length < rule.min) {
        return { field, message: `${field} must be at least ${rule.min} characters`, value };
      }
      if (rule.max !== undefined && value.length > rule.max) {
        return { field, message: `${field} must be at most ${rule.max} characters`, value };
      }
      if (rule.email && !isValidEmail(value)) {
        return { field, message: `${field} must be a valid email address`, value };
      }
      break;

    case 'number':
      if (typeof value !== 'number' || isNaN(value)) {
        return { field, message: `${field} must be a number`, value };
      }
      if (rule.min !== undefined && value < rule.min) {
        return { field, message: `${field} must be at least ${rule.min}`, value };
      }
      if (rule.max !== undefined && value > rule.max) {
        return { field, message: `${field} must be at most ${rule.max}`, value };
      }
      if (rule.integer && !Number.isInteger(value)) {
        return { field, message: `${field} must be an integer`, value };
      }
      break;

    case 'boolean':
      if (typeof value !== 'boolean') {
        return { field, message: `${field} must be a boolean`, value };
      }
      break;

    case 'array':
      if (!Array.isArray(value)) {
        return { field, message: `${field} must be an array`, value };
      }
      if (rule.min !== undefined && value.length < rule.min) {
        return { field, message: `${field} must have at least ${rule.min} items`, value };
      }
      if (rule.max !== undefined && value.length > rule.max) {
        return { field, message: `${field} must have at most ${rule.max} items`, value };
      }
      if (rule.items) {
        for (let i = 0; i < value.length; i++) {
          const itemError = validateValue(value[i], `${field}[${i}]`, rule.items);
          if (itemError) return itemError;
        }
      }
      break;

    case 'object':
      if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return { field, message: `${field} must be an object`, value };
      }
      if (rule.schema) {
        const nestedErrors = validateObject(value as Record<string, unknown>, rule.schema);
        if (nestedErrors.length > 0) {
          return { field, message: nestedErrors[0].message, value };
        }
      }
      break;

    case 'enum':
      if (typeof value !== 'string' || !rule.values.includes(value)) {
        return { field, message: `${field} must be one of: ${rule.values.join(', ')}`, value };
      }
      break;

    case 'uuid':
      if (typeof value !== 'string' || !isValidUUID(value)) {
        return { field, message: `${field} must be a valid UUID`, value };
      }
      break;

    case 'regex':
      if (typeof value !== 'string' || !rule.pattern.test(value)) {
        return { field, message: `${field} format is invalid`, value };
      }
      break;

    default:
      return { field, message: `Unknown validation type for ${field}`, value };
  }

  return null;
}

// Validate an object against a schema
function validateObject(
  obj: Record<string, unknown>,
  schema: ValidationSchema
): ValidationError[] {
  const errors: ValidationError[] = [];

  for (const [field, rule] of Object.entries(schema)) {
    const error = validateValue(obj[field], field, rule);
    if (error) errors.push(error);
  }

  return errors;
}

// Email validation helper
function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// UUID validation helper
function isValidUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

// Validation middleware factory
export function validateBody(schema: ValidationSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const errors = validateObject(req.body, schema);

    if (errors.length > 0) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: { errors },
        },
      });
      return;
    }

    next();
  };
}

// Validate query parameters
export function validateQuery(schema: ValidationSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const errors = validateObject(req.query as Record<string, unknown>, schema);

    if (errors.length > 0) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Query validation failed',
          details: { errors },
        },
      });
      return;
    }

    next();
  };
}

// Validate URL parameters
export function validateParams(schema: ValidationSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const errors = validateObject(req.params as Record<string, unknown>, schema);

    if (errors.length > 0) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Parameter validation failed',
          details: { errors },
        },
      });
      return;
    }

    next();
  };
}

// Common validation schemas
export const schemas = {
  // User schemas
  register: {
    email: { type: 'string', email: true, required: true },
    password: { type: 'string', min: 8, max: 128, required: true },
    firstName: { type: 'string', min: 1, max: 100, required: true },
    lastName: { type: 'string', min: 1, max: 100, required: true },
    companyName: { type: 'string', min: 1, max: 255, required: false },
  } as ValidationSchema,

  login: {
    email: { type: 'string', email: true, required: true },
    password: { type: 'string', required: true },
  } as ValidationSchema,

  // Cart schemas
  addToCart: {
    itemId: { type: 'uuid', required: true },
    type: { type: 'enum', values: ['plan', 'addon'], required: true },
    quantity: { type: 'number', min: 1, integer: true, required: true },
    billingInterval: { type: 'enum', values: ['monthly', 'quarterly', 'annual'], required: false },
  } as ValidationSchema,

  applyCoupon: {
    code: { type: 'string', min: 1, max: 50, required: true },
  } as ValidationSchema,

  // Checkout schemas
  checkout: {
    paymentMethodId: { type: 'string', required: true },
    billingAddress: {
      type: 'object',
      required: false,
      schema: {
        line1: { type: 'string', required: true },
        line2: { type: 'string', required: false },
        city: { type: 'string', required: true },
        state: { type: 'string', required: true },
        postalCode: { type: 'string', required: true },
        country: { type: 'string', min: 2, max: 2, required: true },
      },
    },
  } as ValidationSchema,

  // Pagination schema
  pagination: {
    page: { type: 'number', min: 1, integer: true, required: false },
    limit: { type: 'number', min: 1, max: 100, integer: true, required: false },
  } as ValidationSchema,

  // Search schema
  search: {
    query: { type: 'string', min: 1, max: 200, required: true },
    page: { type: 'number', min: 1, integer: true, required: false },
    limit: { type: 'number', min: 1, max: 50, integer: true, required: false },
    sortBy: { type: 'enum', values: ['relevance', 'price_asc', 'price_desc', 'name', 'popularity'], required: false },
  } as ValidationSchema,

  // UUID parameter
  uuidParam: {
    id: { type: 'uuid', required: true },
  } as ValidationSchema,
};

// Sanitization middleware
export function sanitizeInput(req: Request, res: Response, next: NextFunction): void {
  // Sanitize string fields
  const sanitize = (obj: Record<string, unknown>): void => {
    for (const key in obj) {
      if (typeof obj[key] === 'string') {
        // Trim strings
        obj[key] = (obj[key] as string).trim();
        
        // Remove potentially dangerous characters
        obj[key] = (obj[key] as string).replace(/[<>]/g, '');
      } else if (typeof obj[key] === 'object' && obj[key] !== null) {
        sanitize(obj[key] as Record<string, unknown>);
      }
    }
  };

  sanitize(req.body as Record<string, unknown>);
  sanitize(req.query as Record<string, unknown>);
  sanitize(req.params as Record<string, unknown>);

  next();
}
