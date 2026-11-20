import { Module } from "@nestjs/common";

import { ChildrenModule } from "../children/children.module";
import { AttemptsController } from "./attempts.controller";
import { AttemptsService } from "./attempts.service";

/** Recording and scoring what children play (TKT-057); lesson progress follows in TKT-058. */
@Module({
  imports: [ChildrenModule],
  controllers: [AttemptsController],
  providers: [AttemptsService],
})
export class ProgressModule {}
