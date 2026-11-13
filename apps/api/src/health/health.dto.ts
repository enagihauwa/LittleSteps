import { ApiProperty } from "@nestjs/swagger";

export class LivenessDto {
  @ApiProperty({ enum: ["ok"], example: "ok" })
  status!: "ok";
}

export class ReadinessDto {
  @ApiProperty({ enum: ["ok", "unavailable"], example: "ok" })
  status!: "ok" | "unavailable";

  @ApiProperty({ description: "True when every dependency check passes." })
  ok!: boolean;

  @ApiProperty({
    description: "State of each registered dependency check. Error details are never exposed.",
    type: "object",
    additionalProperties: { type: "string", enum: ["up", "down"] },
    example: { database: "up" },
  })
  checks!: Record<string, "up" | "down">;
}
