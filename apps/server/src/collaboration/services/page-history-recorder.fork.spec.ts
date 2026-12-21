import { PageHistoryRecorderService } from '../services/page-history-recorder.service';
import { EventName } from '../../common/events/event.contants';
import { QueueJob } from '../../integrations/queue/constants';

// Fork hook-ins only: saveSnapshot (upstream, transactional) is stubbed.
function makeService(snapshot: any) {
  const notificationQueue = { add: jest.fn().mockResolvedValue(undefined) };
  const generalQueue = {
    add: jest.fn().mockReturnValue({ catch: jest.fn() }),
  };
  const eventEmitter = { emit: jest.fn() };
  const service: any = new PageHistoryRecorderService(
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    notificationQueue as any,
    generalQueue as any,
    eventEmitter as any,
  );
  service.saveSnapshot = jest.fn().mockResolvedValue(snapshot);
  return { service, notificationQueue, eventEmitter };
}

const page = {
  id: 'p1',
  spaceId: 's1',
  workspaceId: 'w1',
  title: null,
  deletedAt: null,
  content: {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'new' }] }],
  },
};

describe('PageHistoryRecorderService fork hooks', () => {
  it('emits PAGE_CONTENT_UPDATED after saving a new history row', async () => {
    const { service, eventEmitter } = makeService({
      historyId: 'hist-1',
      page,
      actorIds: [],
      notify: true,
    });

    await service.recordPageHistory('p1');

    expect(eventEmitter.emit).toHaveBeenCalledWith(
      EventName.PAGE_CONTENT_UPDATED,
      {
        pageId: 'p1',
        spaceId: 's1',
        workspaceId: 'w1',
        historyId: 'hist-1',
        actorIds: [],
      },
    );
  });

  it('queues the page update job and emits PAGE_HISTORY_RECORDED for ee listeners', async () => {
    const { service, notificationQueue, eventEmitter } = makeService({
      historyId: 'hist-1',
      page,
      actorIds: ['u1'],
      notify: true,
    });

    await service.recordPageHistory('p1');

    expect(notificationQueue.add).toHaveBeenCalledWith(
      QueueJob.PAGE_UPDATED,
      expect.objectContaining({ pageId: 'p1', actorIds: ['u1'] }),
    );
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      EventName.PAGE_HISTORY_RECORDED,
      {
        pageId: 'p1',
        spaceId: 's1',
        workspaceId: 'w1',
        historyId: 'hist-1',
        contributorIds: ['u1'],
        title: null,
        hadPreviousContent: true,
      },
    );
  });

  it('emits nothing when no new version was saved', async () => {
    const { service, eventEmitter } = makeService({ historyId: 'hist-0' });

    await expect(service.recordPageHistory('p1')).resolves.toBe('hist-0');
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });
});
