import { Module } from "@nestjs/common";
import { APP_FILTER, APP_PIPE } from "@nestjs/core";

import { AllExceptionsFilter } from "./filters/all-exceptions.filter";
import { createValidationPipe } from "./pipes/validation.pipe";

/** Registers the global error filter and validation pipe (applies in tests too). */
@Module({
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_PIPE, useFactory: createValidationPipe },
  ],
})
export class CommonModule {}
