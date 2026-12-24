import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { computePageHistoryContentHash } from '../../common/helpers/page-history-hash';
import { PageVerificationChangesService } from './page-verification-changes.service';

const user = { id: 'u1', workspaceId: 'w1' } as any;
const doc = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

function setup(overrides: { page?: any; detail?: any; history?: any } = {}) {
  const page = {
    id: 'p1',
    workspaceId: 'w1',
    title: 'Title',
    content: doc('now'),
    updatedAt: new Date('2026-12-02T00:00:00Z'),
    deletedAt: null,
    lastUpdatedBy: { id: 'u2', name: 'Bo' },
    ...overrides.page,
  };
  const history: Record<string, any> = overrides.history ?? {};
  const repo = {
    findDetailByPageId: jest.fn().mockResolvedValue(overrides.detail),
    findLatestByPageId: jest.fn().mockResolvedValue(overrides.detail),
    update: jest.fn(),
  };
  const pageRepo = { findById: jest.fn().mockResolvedValue(page) };
  const access = { validateCanView: jest.fn() };
  const historyRepo = {
    findById: jest.fn(async (id: string) => history[id]),
    findPageLastHistory: jest.fn().mockResolvedValue(history.last),
    saveHistory: jest.fn().mockResolvedValue({ id: 'h-new' }),
  };
  const collab = { handleYjsEvent: jest.fn() };
  const service = new PageVerificationChangesService(
    repo as any,
    pageRepo as any,
    access as any,
    historyRepo as any,
    collab as any,
  );
  return { service, page, repo, access, historyRepo, collab };
}

describe('PageVerificationChangesService revision', () => {
  it('flushes live edits before reading the page', async () => {
    const { service, collab } = setup();
    await service.getRevision('p1', user);
    expect(collab.handleYjsEvent).toHaveBeenCalledWith(
      'flushDocument',
      'page.p1',
      {},
      true,
    );
  });

  it('changes when the content or title changes, and only then', async () => {
    const revision = async (page: any) =>
      (await setup({ page }).service.getRevision('p1', user)).reviewRevision;
    const base = await revision({});
    expect(await revision({ updatedAt: new Date() })).toBe(base);
    expect(await revision({ content: doc('later') })).not.toBe(base);
    expect(await revision({ title: 'Other' })).not.toBe(base);
  });

  it('rejects a stale revision and accepts the current or a missing one', async () => {
    const { service } = setup();
    const { reviewRevision } = await service.getRevision('p1', user);
    await expect(service.assertFresh('p1', 'stale', user)).rejects.toThrow(
      ConflictException,
    );
    await expect(
      service.assertFresh('p1', reviewRevision, user),
    ).resolves.toBeUndefined();
    await expect(
      service.assertFresh('p1', undefined, user),
    ).resolves.toBeUndefined();
  });

  it('refuses a user who cannot view the page', async () => {
    const { service, access } = setup();
    access.validateCanView.mockRejectedValue(new ForbiddenException());
    await expect(service.getRevision('p1', user)).rejects.toThrow(
      ForbiddenException,
    );
  });
});

describe('PageVerificationChangesService.getChanges', () => {
  const detail = {
    id: 'pv1',
    type: 'qms',
    verifiedHistoryId: 'h1',
    verifiedAt: new Date('2026-12-01T00:00:00Z'),
    verifiedBy: { id: 'u3', name: 'Cy' },
    rejectedHistoryId: null,
  };

  it('compares the current page with the approved version', async () => {
    const { service } = setup({
      detail,
      history: {
        h1: { id: 'h1', pageId: 'p1', title: 'Title', content: doc('old') },
      },
    });
    const changes = await service.getChanges('p1', user);
    expect(changes.type).toBe('qms');
    expect(changes.rejected).toBeNull();
    expect(changes.verified).toEqual({
      historyId: 'h1',
      title: 'Title',
      content: doc('old'),
      hasChanges: true,
      documentChanged: true,
      verifiedAt: '2026-12-01T00:00:00.000Z',
      verifiedBy: { id: 'u3', name: 'Cy' },
    });
    expect(changes.current).toEqual({
      title: 'Title',
      content: doc('now'),
      updatedAt: '2026-12-02T00:00:00.000Z',
      lastUpdatedBy: { id: 'u2', name: 'Bo' },
    });
  });

  it('reports a title-only change as not changing the document', async () => {
    const { service } = setup({
      detail,
      history: {
        h1: { id: 'h1', pageId: 'p1', title: 'Old', content: doc('now') },
      },
    });
    const { verified } = await service.getChanges('p1', user);
    expect(verified).toMatchObject({
      hasChanges: true,
      documentChanged: false,
    });
  });

  it('never returns history belonging to another page', async () => {
    const { service } = setup({
      detail,
      history: { h1: { id: 'h1', pageId: 'p2', content: doc('secret') } },
    });
    expect((await service.getChanges('p1', user)).verified).toBeNull();
  });

  it('404s when the page has no verification', async () => {
    const { service } = setup({ detail: undefined });
    await expect(service.getChanges('p1', user)).rejects.toThrow(
      NotFoundException,
    );
  });
});

describe('PageVerificationChangesService.recordBaseline', () => {
  it('stores a new snapshot when the last history is outdated', async () => {
    const { service, repo, historyRepo } = setup({
      detail: { id: 'pv1', type: 'expiring' },
      history: { last: { id: 'h0', title: 'Title', contentHash: 'old' } },
    });
    await service.recordBaseline('p1', 'verified', user);
    expect(historyRepo.saveHistory).toHaveBeenCalled();
    expect(repo.update).toHaveBeenCalledWith('pv1', {
      verifiedHistoryId: 'h-new',
    });
  });

  it('reuses the last history when it matches the page', async () => {
    const { service, repo, historyRepo } = setup({
      detail: { id: 'pv1', type: 'qms', status: 'draft' },
      history: {
        last: {
          id: 'h0',
          title: 'Title',
          contentHash: computePageHistoryContentHash(doc('now')),
        },
      },
    });
    await service.recordBaseline('p1', 'rejected', user);
    expect(historyRepo.saveHistory).not.toHaveBeenCalled();
    expect(repo.update).toHaveBeenCalledWith('pv1', {
      rejectedHistoryId: 'h0',
    });
  });

  it('looks up the verification by page id when given a slug id', async () => {
    const { service, repo } = setup({
      detail: { id: 'pv1', type: 'expiring' },
    });
    await service.recordBaseline('slug-1', 'verified', user);
    expect(repo.findLatestByPageId).toHaveBeenCalledWith('p1');
  });

  it('records nothing while a QMS review is still waiting for approvals', async () => {
    const { service, repo } = setup({
      detail: { id: 'pv1', type: 'qms', status: 'in_approval' },
    });
    await service.recordBaseline('p1', 'verified', user);
    expect(repo.update).not.toHaveBeenCalled();
  });
});
