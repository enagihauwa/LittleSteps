import type { ApiFieldError } from "@littlesteps/shared";
import { type ValidationError, ValidationPipe } from "@nestjs/common";

import { ValidationFailedException } from "../filters/all-exceptions.filter";

/** Flattens class-validator's nested errors into `{ field, message }` pairs. */
export function flattenValidationErrors(errors: ValidationError[], parent = ""): ApiFieldError[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own = Object.values(error.constraints ?? {}).map((message) => ({ field, message }));
    return [...own, ...flattenValidationErrors(error.children ?? [], field)];
  });
}

/**
 * Strict input validation for every DTO: unknown properties are rejected (not silently
 * dropped), types are transformed, and failures carry per-field details.
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: { enableImplicitConversion: false },
    stopAtFirstError: true,
    exceptionFactory: (errors) => new ValidationFailedException(flattenValidationErrors(errors)),
  });
}
