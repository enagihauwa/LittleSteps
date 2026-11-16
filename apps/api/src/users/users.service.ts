import { Injectable } from "@nestjs/common";

import { Prisma } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { ParentDto } from "./parent.dto";

/** Thrown when an account already exists for the email. Mapped to a response by AuthService. */
export class EmailAlreadyRegisteredError extends Error {
  constructor() {
    super("An account already exists for this email");
    this.name = "EmailAlreadyRegisteredError";
  }
}

/** The fields a parent is shown with: deliberately excludes `passwordHash`. */
const PARENT_PUBLIC_FIELDS = {
  id: true,
  email: true,
  displayName: true,
  createdAt: true,
} as const;

/** A parent plus the stored password hash. Only login uses this; it never leaves the server. */
export interface ParentWithHash extends ParentDto {
  passwordHash: string;
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Creates a parent. The database's unique constraint on `email` is the single source of truth
   * for duplicates, so two simultaneous registrations cannot both succeed (a check-then-insert
   * would race).
   */
  async createParent(input: {
    email: string;
    passwordHash: string;
    displayName: string;
  }): Promise<ParentDto> {
    try {
      return await this.prisma.parent.create({
        data: input,
        select: PARENT_PUBLIC_FIELDS,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new EmailAlreadyRegisteredError();
      }
      throw error;
    }
  }

  /** For login only: the parent with the stored hash, or null. `email` must already be normalised. */
  findForLogin(email: string): Promise<ParentWithHash | null> {
    return this.prisma.parent.findUnique({
      where: { email },
      select: { ...PARENT_PUBLIC_FIELDS, passwordHash: true },
    });
  }

  /** Replaces the stored hash (used to upgrade an old hash to today's settings after a login). */
  async updatePasswordHash(parentId: string, passwordHash: string): Promise<void> {
    await this.prisma.parent.update({ where: { id: parentId }, data: { passwordHash } });
  }
}
