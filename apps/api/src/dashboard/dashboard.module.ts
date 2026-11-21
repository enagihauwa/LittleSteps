import { Module } from "@nestjs/common";

import { ChildrenModule } from "../children/children.module";
import { DashboardController } from "./dashboard.controller";
import { DashboardService } from "./dashboard.service";

/** What a parent sees about a child (TKT-064: summary; history and practice follow in TKT-065). */
@Module({
  imports: [ChildrenModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
