import { findHighestUserSpaceRole } from '@docmost/db/repos/space/utils';
import { UserSpaceAccessRow } from '@docmost/db/repos/space/types';
import { SpaceRole } from '../../common/helpers/types/permission';

/**
 * Collapses a member's roles in a space into the single `role` the client shows.
 * Workspace admins are implicit ADMINs of non-personal spaces (no space_members row).
 */
export function toMemberSpaceRow(
  { roles, ...space }: UserSpaceAccessRow,
  isWorkspaceAdmin: boolean,
) {
  const all =
    isWorkspaceAdmin && !space.isPersonal ? [...roles, SpaceRole.ADMIN] : roles;
  return {
    ...space,
    role: findHighestUserSpaceRole(all.map((role) => ({ userId: '', role }))),
  };
}
