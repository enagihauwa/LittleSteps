import { Module } from "@nestjs/common";

import { ChildrenModule } from "../children/children.module";
import { LessonsController } from "../lessons/lessons.controller";
import { LessonsService } from "../lessons/lessons.service";
import { CategoriesController } from "./categories.controller";
import { CategoriesService } from "./categories.service";

/** Learning content for children: categories, lessons (TKT-035). Activities follow in TKT-036. */
@Module({
  imports: [ChildrenModule],
  controllers: [CategoriesController, LessonsController],
  providers: [CategoriesService, LessonsService],
})
export class ContentModule {}
