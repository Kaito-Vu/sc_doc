import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import { PageRepo } from '@docmost/db/repos/page/page.repo';
import { PageHistoryRepo } from '@docmost/db/repos/page/page-history.repo';
import { User } from '@docmost/db/types/entity.types';
import { PageAccessService } from '../../core/page/page-access/page-access.service';
import { isSameTitle } from '../../core/page/verification/page-verification-invalidation.utils';
import { CollaborationGateway } from '../../collaboration/collaboration.gateway';
import { computePageHistoryContentHash } from '../../common/helpers/page-history-hash';
import { loadLivePage } from '../common/load-page';
import { PageVerificationRepo } from './page-verification.repo';

// What reviewers saw, what they approved or rejected, and what has moved since.
@Injectable()
export class PageVerificationChangesService {
  constructor(
    private readonly pageVerificationRepo: PageVerificationRepo,
    private readonly pageRepo: PageRepo,
    private readonly pageAccessService: PageAccessService,
    private readonly pageHistoryRepo: PageHistoryRepo,
    private readonly collaborationGateway: CollaborationGateway,
  ) {}

  private async getCurrentPage(pageId: string, user: User) {
    const find = {
      findById: (id: string) =>
        this.pageRepo.findById(id, {
          includeContent: true,
          includeLastUpdatedBy: true,
        }),
    };
    const page = await loadLivePage(find, pageId, user.workspaceId);
    await this.pageAccessService.validateCanView(page, user);
    // Edits still held by the collaboration server must be part of the answer.
    await this.collaborationGateway.handleYjsEvent(
      'flushDocument',
      `page.${page.id}`,
      {},
      true,
    );
    return loadLivePage(find, page.id, user.workspaceId);
  }

  private revisionOf(page: { id: string; title: string; content: unknown }) {
    return createHash('sha256')
      .update(JSON.stringify([page.id, page.title ?? '', page.content ?? null]))
      .digest('hex');
  }

  async getRevision(pageId: string, user: User) {
    const page = await this.getCurrentPage(pageId, user);
    return { reviewRevision: this.revisionOf(page) };
  }

  // ponytail: check-then-act, an edit landing between this and the write slips
  // through (core invalidation still catches it); lock the page row if that matters.
  // A missing revision is accepted: the expiring "Verify" button sends none.
  async assertFresh(pageId: string, revision: string | undefined, user: User) {
    if (!revision) return;
    const current = await this.getRevision(pageId, user);
    if (current.reviewRevision !== revision) {
      throw new ConflictException(
        'The page changed since you opened it. Review it again.',
      );
    }
  }

  async getChanges(pageId: string, user: User) {
    const page = await this.getCurrentPage(pageId, user);
    const verification = await this.pageVerificationRepo.findDetailByPageId(
      page.id,
    );
    if (!verification) {
      throw new NotFoundException('Verification not found');
    }

    const baseline = async (historyId: string | null) => {
      if (!historyId) return null;
      const history = await this.pageHistoryRepo.findById(historyId, {
        includeContent: true,
      });
      if (!history || history.pageId !== page.id) return null;
      const documentChanged =
        computePageHistoryContentHash(history.content) !==
        computePageHistoryContentHash(page.content);
      return {
        historyId: history.id,
        title: history.title,
        content: history.content,
        hasChanges: documentChanged || !isSameTitle(history.title, page.title),
        documentChanged,
      };
    };

    const [verified, rejected] = await Promise.all([
      baseline(verification.verifiedHistoryId),
      baseline(verification.rejectedHistoryId),
    ]);

    return {
      type: verification.type,
      verified: verified && {
        ...verified,
        verifiedAt: verification.verifiedAt?.toISOString() ?? null,
        verifiedBy: verification.verifiedBy ?? null,
      },
      rejected: rejected && {
        ...rejected,
        rejectedAt: verification.rejectedAt?.toISOString() ?? null,
        rejectedBy: verification.rejectedBy ?? null,
      },
      current: {
        title: page.title,
        content: page.content,
        updatedAt: page.updatedAt.toISOString(),
        lastUpdatedBy: (page as { lastUpdatedBy?: unknown }).lastUpdatedBy ?? null,
      },
    };
  }

  // Call after a decision succeeded: remembers the document it was made on.
  async recordBaseline(
    pageId: string,
    kind: 'verified' | 'rejected',
    user: User,
  ) {
    // pageId may be a slug id; the verification table only knows the page id.
    const page = await this.getCurrentPage(pageId, user);
    const verification = await this.pageVerificationRepo.findLatestByPageId(
      page.id,
    );
    if (!verification) return;
    // An approval only counts once every reviewer has approved.
    if (
      kind === 'verified' &&
      verification.type === 'qms' &&
      verification.status !== 'approved'
    ) {
      return;
    }

    const last =await this.pageHistoryRepo.findPageLastHistory(page.id);
    const matches =
      last &&
      last.title === page.title &&
      last.contentHash === computePageHistoryContentHash(page.content);
    const { id } = matches ? last : await this.pageHistoryRepo.saveHistory(page);

    await this.pageVerificationRepo.update(
      verification.id,
      kind === 'verified'
        ? { verifiedHistoryId: id }
        : { rejectedHistoryId: id },
    );
  }
}
