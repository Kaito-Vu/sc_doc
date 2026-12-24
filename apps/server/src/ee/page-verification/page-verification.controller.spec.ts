import { Test } from '@nestjs/testing';
import { PageVerificationController } from './page-verification.controller';
import { PageVerificationService } from './page-verification.service';
import { PageVerificationChangesService } from './page-verification-changes.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { FeatureGateGuard } from '../common/guards/feature-gate.guard';

async function buildController(
  service: Partial<PageVerificationService>,
  changes: Partial<PageVerificationChangesService> = {
    assertFresh: jest.fn(),
    recordBaseline: jest.fn(),
  },
) {
  const module = await Test.createTestingModule({
    controllers: [PageVerificationController],
    providers: [
      { provide: PageVerificationService, useValue: service },
      { provide: PageVerificationChangesService, useValue: changes },
    ],
  })
    .overrideGuard(JwtAuthGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(FeatureGateGuard)
    .useValue({ canActivate: () => true })
    .compile();

  return module.get(PageVerificationController);
}

describe('PageVerificationController review endpoints', () => {
  const user = { id: 'u1' } as any;

  it('delegates submit-for-review to the service', async () => {
    const service = { submit: jest.fn().mockResolvedValue(undefined) };
    const controller = await buildController(service as any);

    await controller.submitForReview({ pageId: 'p1' }, user);

    expect(service.submit).toHaveBeenCalledWith('p1', user);
  });

  it('delegates approve-review to the service', async () => {
    const service = { approve: jest.fn().mockResolvedValue(undefined) };
    const controller = await buildController(service as any);

    await controller.approveReview({ pageId: 'p1' }, user);

    expect(service.approve).toHaveBeenCalledWith('p1', user);
  });

  it('delegates reject-review to the service', async () => {
    const service = { reject: jest.fn().mockResolvedValue(undefined) };
    const controller = await buildController(service as any);
    const body = { pageId: 'p1', comment: 'please fix' };

    await controller.rejectReview(body, user);

    expect(service.reject).toHaveBeenCalledWith(body, user);
  });

  it('delegates request-clarification to the service', async () => {
    const service = {
      requestClarification: jest.fn().mockResolvedValue(undefined),
    };
    const controller = await buildController(service as any);

    await controller.requestClarification({ pageId: 'p1' }, user);

    expect(service.requestClarification).toHaveBeenCalledWith('p1', user);
  });

  it('delegates review-payload to the service and returns its result', async () => {
    const payload = { verification: {}, reviews: [], permissions: {} };
    const service = {
      getReviewPayload: jest.fn().mockResolvedValue(payload),
    };
    const controller = await buildController(service as any);

    const result = await controller.reviewPayload({ pageId: 'p1' }, user);

    expect(service.getReviewPayload).toHaveBeenCalledWith('p1', user);
    expect(result).toBe(payload);
  });
});

describe('PageVerificationController review revision', () => {
  const user = { id: 'u1' } as any;
  const workspace = { id: 'w1' } as any;
  const conflict = () => jest.fn().mockRejectedValue(new Error('stale'));

  it('does not verify or set up against a stale revision', async () => {
    const service = { verify: jest.fn(), setup: jest.fn() };
    const controller = await buildController(service as any, {
      assertFresh: conflict(),
    });

    await expect(
      controller.verify({ pageId: 'p1', reviewRevision: 'old' }, user),
    ).rejects.toThrow('stale');
    await expect(
      controller.setup(
        { pageId: 'p1', reviewRevision: 'old', verifierIds: [] },
        user,
        workspace,
      ),
    ).rejects.toThrow('stale');
    expect(service.verify).not.toHaveBeenCalled();
    expect(service.setup).not.toHaveBeenCalled();
  });

  it('records the baseline after verify, approve and reject', async () => {
    const service = {
      verify: jest.fn(),
      approve: jest.fn(),
      reject: jest.fn(),
    };
    const changes = { assertFresh: jest.fn(), recordBaseline: jest.fn() };
    const controller = await buildController(service as any, changes);

    await controller.verify({ pageId: 'p1' }, user);
    await controller.approveReview({ pageId: 'p2' }, user);
    await controller.rejectReview({ pageId: 'p3', comment: 'no' }, user);

    expect(changes.recordBaseline.mock.calls).toEqual([
      ['p1', 'verified', user],
      ['p2', 'verified', user],
      ['p3', 'rejected', user],
    ]);
  });
});
