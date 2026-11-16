import { ApiProperty } from "@nestjs/swagger";

/** A parent as the API shows them. Never includes the password hash or anything secret. */
export class ParentDto {
  @ApiProperty({ format: "uuid", example: "0b6c8c6e-6a43-4b7e-9d52-1c1f0d2f6a11" })
  id!: string;

  @ApiProperty({ example: "ada@example.com", description: "Stored trimmed and lower-cased." })
  email!: string;

  @ApiProperty({ example: "Ada", maxLength: 60 })
  displayName!: string;

  @ApiProperty({
    type: Number,
    nullable: true,
    minimum: 5,
    maximum: 120,
    description: "Minutes of continuous play before a calm break reminder; null = off.",
  })
  breakReminderMinutes!: number | null;

  @ApiProperty({ format: "date-time" })
  createdAt!: Date;
}
