import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module";
import { ChildrenModule } from "../children/children.module";
import { ExportService } from "./export.service";
import { PrivacyController } from "./privacy.controller";

/** A parent's access right: download their data (TKT-070). Erasure lives with the account and children. */
@Module({
  imports: [AuthModule, ChildrenModule],
  controllers: [PrivacyController],
  providers: [ExportService],
})
export class PrivacyModule {}
