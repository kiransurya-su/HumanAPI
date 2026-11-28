import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { AnyZodObject, ZodEffects } from 'zod';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';

type SchemaType = AnyZodObject | ZodEffects<AnyZodObject>;

export interface ValidationSchemas {
  body?: SchemaType;
  query?: SchemaType;
  params?: SchemaType;
}

export function validateRequest(schemas: ValidationSchemas): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const details = err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        }));
        next(new AppError(400, 'VALIDATION_ERROR', 'Invalid request payload', details));
        return;
      }
      next(err);
    }
  };
}
