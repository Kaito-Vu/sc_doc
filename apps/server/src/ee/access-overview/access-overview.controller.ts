import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Post,
  UseGuards,
} from '@nestjs/common';
import { IntersectionType } from '@nestjs/mapped-types';
import { User, Workspace } from '@docmost/db/types/entity.types';
import { PaginationOptions } from '@docmost/db/pagination/pagination-options';
import { GroupRepo } from '@docmost/db/repos/group/group.repo';
import { SpaceMemberRepo } from '@docmost/db/repos/space/space-member.repo';
import { UserRepo } from '@docmost/db/repos/user/user.repo';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { AuthWorkspace } from '../../common/decorators/auth-workspace.decorator';
import { Feature } from '../../common/features';
import { UserRole } from '../../common/helpers/types/permission';
import WorkspaceAbilityFactory from '../../core/casl/abilities/workspace-ability.factory';
import {
  WorkspaceCaslAction,
  WorkspaceCaslSubject,
} from '../../core/casl/interfaces/workspace-ability.type';
import { UserIdDto } from '../../core/user/dto/user-id.dto';
import { GroupIdDto } from '../../core/group/dto/group-id.dto';
import { RequireFeature } from '../common/decorators/require-feature.decorator';
import { toMemberSpaceRow } from './access-overview.rows';

class UserAccessListDto extends IntersectionType(
  UserIdDto,
  PaginationOptions,
) {}
class GroupAccessListDto extends IntersectionType(
  GroupIdDto,
  PaginationOptions,
) {}

// Reveals memberships of spaces the caller may not belong to: admins only.
@UseGuards(JwtAuthGuard)
@Controller()
export class AccessOverviewController {
  constructor(
    private readonly spaceMemberRepo: SpaceMemberRepo,
    private readonly groupRepo: GroupRepo,
    private readonly userRepo: UserRepo,
    private readonly workspaceAbility: WorkspaceAbilityFactory,
  ) {}

  private async findMember(user: User, workspace: Workspace, userId: string) {
    this.assertCanManage(user, workspace, WorkspaceCaslSubject.Member);
    const member = await this.userRepo.findById(userId, workspace.id);
    if (!member) throw new NotFoundException('User not found');
    return member;
  }

  private async findGroup(user: User, workspace: Workspace, groupId: string) {
    this.assertCanManage(user, workspace, WorkspaceCaslSubject.Group);
    const group = await this.groupRepo.findById(groupId, workspace.id, {
      includeMemberCount: true,
      adminView: true,
    });
    if (!group) throw new NotFoundException('Group not found');
    return group;
  }

  private assertCanManage(
    user: User,
    workspace: Workspace,
    subject: WorkspaceCaslSubject,
  ) {
    const ability = this.workspaceAbility.createForUser(user, workspace);
    if (ability.cannot(WorkspaceCaslAction.Manage, subject)) {
      throw new ForbiddenException();
    }
  }

  @HttpCode(HttpStatus.OK)
  @Post('users/access/summary')
  @RequireFeature(Feature.ACCESS_OVERVIEW)
  async userSummary(
    @Body() dto: UserIdDto,
    @AuthUser() user: User,
    @AuthWorkspace() workspace: Workspace,
  ) {
    await this.findMember(user, workspace, dto.userId);
    const [spaceCount, groupCount] = await Promise.all([
      this.spaceMemberRepo.countUserSpaces(dto.userId, workspace.id),
      this.groupRepo.countUserGroups(dto.userId, workspace.id),
    ]);
    return {
      spaceCount: Number(spaceCount),
      groupCount: Number(groupCount),
    };
  }

  @HttpCode(HttpStatus.OK)
  @Post('users/access/spaces')
  @RequireFeature(Feature.ACCESS_OVERVIEW)
  async userSpaces(
    @Body() dto: UserAccessListDto,
    @AuthUser() user: User,
    @AuthWorkspace() workspace: Workspace,
  ) {
    const member = await this.findMember(user, workspace, dto.userId);
    const isAdmin =
      !member.deactivatedAt &&
      (member.role === UserRole.OWNER || member.role === UserRole.ADMIN);
    const page = await this.spaceMemberRepo.getUserSpaceAccessPaginated(
      dto.userId,
      workspace.id,
      dto,
    );
    return {
      ...page,
      items: page.items.map((space) => toMemberSpaceRow(space, isAdmin)),
    };
  }

  @HttpCode(HttpStatus.OK)
  @Post('users/access/groups')
  @RequireFeature(Feature.ACCESS_OVERVIEW)
  async userGroups(
    @Body() dto: UserAccessListDto,
    @AuthUser() user: User,
    @AuthWorkspace() workspace: Workspace,
  ) {
    await this.findMember(user, workspace, dto.userId);
    const page = await this.groupRepo.getUserGroupsPaginated(
      dto.userId,
      workspace.id,
      dto,
    );
    return {
      ...page,
      items: page.items.map((group) => ({
        ...group,
        memberCount: Number(
          (group as typeof group & { memberCount: number }).memberCount,
        ),
        spaceCount: Number(group.spaceCount),
      })),
    };
  }

  @HttpCode(HttpStatus.OK)
  @Post('groups/access/summary')
  @RequireFeature(Feature.ACCESS_OVERVIEW)
  async groupSummary(
    @Body() dto: GroupIdDto,
    @AuthUser() user: User,
    @AuthWorkspace() workspace: Workspace,
  ) {
    const group = await this.findGroup(user, workspace, dto.groupId);
    const spaceCount = await this.spaceMemberRepo.countGroupSpaces(
      dto.groupId,
      workspace.id,
    );
    return {
      spaceCount: Number(spaceCount),
      memberCount: Number(
        (group as typeof group & { memberCount: number }).memberCount,
      ),
    };
  }

  @HttpCode(HttpStatus.OK)
  @Post('groups/access/spaces')
  @RequireFeature(Feature.ACCESS_OVERVIEW)
  async groupSpaces(
    @Body() dto: GroupAccessListDto,
    @AuthUser() user: User,
    @AuthWorkspace() workspace: Workspace,
  ) {
    await this.findGroup(user, workspace, dto.groupId);
    return this.spaceMemberRepo.getGroupSpacesPaginated(
      dto.groupId,
      workspace.id,
      dto,
    );
  }
}
