import { ForbiddenException } from '@nestjs/common';
import { Page } from '@docmost/db/types/entity.types';
import { isPageLockEnabled } from './page-lock.enabled';

export const PAGE_LOCK_TTL_MS = 24 * 60 * 60 * 1000;

// A lock lapses 24h after it was taken, regardless of later edits.
export function isPageLockActive(
  page: Partial<Pick<Page, 'isLocked' | 'lockedAt'>>,
): boolean {
  if (!page.isLocked || !page.lockedAt) return false;
  return Date.now() - new Date(page.lockedAt).getTime() < PAGE_LOCK_TTL_MS;
}

export function isPageLockedForUser(
  page: Partial<Pick<Page, 'isLocked' | 'lockedAt' | 'lockedById'>>,
  userId: string,
): boolean {
  return isPageLockActive(page) && page.lockedById !== userId;
}

// Core access checks may pass a narrowed page (Pick<'id' | 'spaceId'>); pages
// without lock columns are treated as unlocked.
type LockablePage = Partial<
  Pick<Page, 'id' | 'isLocked' | 'lockedAt' | 'lockedById' | 'workspaceId'>
>;

// Same as isPageLockedForUser, but only when the plugin is enabled.
export async function isPageLockEnforced(
  page: LockablePage,
  userId: string,
): Promise<boolean> {
  return (
    !!page.workspaceId &&
    isPageLockedForUser(page, userId) &&
    (await isPageLockEnabled(page.workspaceId))
  );
}

export async function assertPageNotLockedForUser(
  page: LockablePage,
  userId: string,
): Promise<void> {
  if (await isPageLockEnforced(page, userId)) {
    throw new ForbiddenException('Page is locked');
  }
}
