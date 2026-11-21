import { Module } from "@nestjs/common";

import { ChildrenModule } from "../children/children.module";
import { RewardsController } from "./rewards.controller";
import { RewardsService } from "./rewards.service";

/** Gentle rewards for what a child has done: the award engine (TKT-061) and the shelf (TKT-062). */
@Module({
  imports: [ChildrenModule],
  controllers: [RewardsController],
  providers: [RewardsService],
  exports: [RewardsService],
})
export class RewardsModule {}
