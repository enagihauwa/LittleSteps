import { POLICY_VERSIONS } from "@littlesteps/shared";
import { Controller, Get } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from "@nestjs/swagger";

import { Public } from "../auth/public.decorator";
import { API_TAGS } from "../openapi/openapi";

export class CurrentPolicyVersionsDto {
  @ApiProperty({ example: POLICY_VERSIONS.privacyNotice })
  privacyNoticeVersion!: string;

  @ApiProperty({ example: POLICY_VERSIONS.terms })
  termsVersion!: string;
}

@Public()
@ApiTags(API_TAGS.PRIVACY)
@Controller("consent")
export class ConsentController {
  @Get("current")
  @ApiOperation({
    summary: "Current policy versions",
    description:
      "The versions of the privacy notice and terms a new parent must accept. Registration with any other version is refused (400).",
  })
  @ApiOkResponse({ type: CurrentPolicyVersionsDto })
  current(): CurrentPolicyVersionsDto {
    return {
      privacyNoticeVersion: POLICY_VERSIONS.privacyNotice,
      termsVersion: POLICY_VERSIONS.terms,
    };
  }
}
