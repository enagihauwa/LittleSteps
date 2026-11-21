import { Module } from "@nestjs/common";

import { RewardsService } from "./rewards.service";

/** Gentle rewards for what a child has done (TKT-061); the reward shelf API follows in TKT-062. */
@Module({
  providers: [RewardsService],
  exports: [RewardsService],
})
export class RewardsModule {}
