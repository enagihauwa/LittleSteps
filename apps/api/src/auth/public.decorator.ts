import { SetMetadata } from "@nestjs/common";

export const IS_PUBLIC_KEY = "isPublic";

/**
 * Every route needs a logged-in parent unless it is marked @Public(). Secure by default: a new
 * endpoint that forgets to say anything is protected, not open.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
