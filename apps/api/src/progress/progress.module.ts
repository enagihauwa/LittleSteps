import { Module } from "@nestjs/common";

import { ChildrenModule } from "../children/children.module";
import { RewardsModule } from "../rewards/rewards.module";
import { AttemptsController } from "./attempts.controller";
import { AttemptsService } from "./attempts.service";
import { ProgressController } from "./progress.controller";
import { ProgressService } from "./progress.service";

/** Recording and scoring what children play (TKT-057) and each child's lesson progress (TKT-058). */
@Module({
  imports: [ChildrenModule, RewardsModule],
  controllers: [AttemptsController, ProgressController],
  providers: [AttemptsService, ProgressService],
})
export class ProgressModule {}
