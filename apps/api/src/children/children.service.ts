import { LIMITS } from "@littlesteps/shared";
import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";

import { Prisma } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { ChildDto } from "./dto/child.dto";

const CHILD_FIELDS = {
  id: true,
  nickname: true,
  ageGroup: true,
  avatarKey: true,
  createdAt: true,
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const NICKNAME_TAKEN_MESSAGE = "You already have a child with this nickname";
export const CHILD_LIMIT_MESSAGE = `You can add up to ${LIMITS.MAX_CHILDREN_PER_PARENT} children`;

/**
 * Child profiles. Every read or change goes through `findOwned`, which answers "not found" for a
 * child that belongs to another parent: other modules must load a child this way too.
 */
@Injectable()
export class ChildrenService {
  constructor(private readonly prisma: PrismaService) {}

  list(parentId: string): Promise<ChildDto[]> {
    return this.prisma.child.findMany({
      where: { parentId },
      orderBy: { createdAt: "asc" },
      select: CHILD_FIELDS,
    });
  }

  /** The child, only if it belongs to this parent. Otherwise 404, the same as for a missing child. */
  async findOwned(parentId: string, childId: string): Promise<ChildDto> {
    const child = UUID.test(childId)
      ? await this.prisma.child.findFirst({
          where: { id: childId, parentId },
          select: CHILD_FIELDS,
        })
      : null;
    if (!child) throw new NotFoundException({ message: "Child not found", code: "NOT_FOUND" });
    return child;
  }

  async create(
    parentId: string,
    data: { nickname: string; ageGroup: ChildDto["ageGroup"]; avatarKey: string },
  ): Promise<ChildDto> {
    return this.nicknameConflictAware(() =>
      this.prisma.$transaction(async (tx) => {
        // Lock the parent row so two simultaneous requests cannot both pass the limit check.
        const locked = await tx.$queryRaw<
          unknown[]
        >`SELECT id FROM "Parent" WHERE id = ${parentId}::uuid FOR UPDATE`;
        // An access token can outlive its account by up to 15 minutes: that is logged out.
        if (locked.length === 0) {
          throw new UnauthorizedException({ message: "Please log in", code: "UNAUTHENTICATED" });
        }
        const count = await tx.child.count({ where: { parentId } });
        if (count >= LIMITS.MAX_CHILDREN_PER_PARENT) {
          throw new ConflictException({ message: CHILD_LIMIT_MESSAGE, code: "CONFLICT" });
        }
        return tx.child.create({ data: { ...data, parentId }, select: CHILD_FIELDS });
      }),
    );
  }

  async update(
    parentId: string,
    childId: string,
    data: { nickname?: string; ageGroup?: ChildDto["ageGroup"]; avatarKey?: string },
  ): Promise<ChildDto> {
    const child = await this.findOwned(parentId, childId);
    if (Object.keys(data).length === 0) return child;
    return this.nicknameConflictAware(() =>
      this.prisma.child.update({ where: { id: childId }, data, select: CHILD_FIELDS }),
    );
  }

  /** The database cascades to progress, attempts and rewards. */
  async delete(parentId: string, childId: string): Promise<void> {
    await this.findOwned(parentId, childId);
    await this.prisma.child.delete({ where: { id: childId } });
  }

  private async nicknameConflictAware<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ConflictException({ message: NICKNAME_TAKEN_MESSAGE, code: "CONFLICT" });
      }
      throw error;
    }
  }
}
