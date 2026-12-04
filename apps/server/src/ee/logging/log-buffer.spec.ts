import { pushLog, readLogs } from './log-buffer';

describe('log-buffer', () => {
  it('splits lines, reads after a cursor, and caps the buffer', () => {
    pushLog('{"msg":"a"}\n{"msg":"b"}\n');
    const first = readLogs(0);
    expect(first.entries.map((e) => e.line)).toEqual(['{"msg":"a"}', '{"msg":"b"}']);

    pushLog('{"msg":"c"}\n');
    const next = readLogs(first.lastSeq);
    expect(next.entries.map((e) => e.line)).toEqual(['{"msg":"c"}']);
    expect(readLogs(next.lastSeq).entries).toEqual([]);

    for (let i = 0; i < 2100; i++) pushLog(`l${i}\n`);
    expect(readLogs(0, 5000).entries).toHaveLength(2000);
    expect(readLogs(0, 10).entries[9].line).toBe('l2099');
  });

  it('redacts emails/tokens and truncates long lines', () => {
    const { lastSeq } = readLogs(0, 1);
    pushLog('u a@b.com Bearer abc.def eyJhbGci.eyJzdWIi.sig\n');
    pushLog('x'.repeat(10000) + '\n');
    const { entries } = readLogs(lastSeq);
    expect(entries[0].line).toBe('u [email] Bearer [redacted] [redacted]');
    expect(entries[1].line).toHaveLength(8192);
  });

  it('lastSeq is the last returned line when cut by limit', () => {
    const { lastSeq: base } = readLogs(0, 1);
    pushLog('p\nq\nr\n');
    const cut = readLogs(base, 2);
    expect(cut.entries.map((e) => e.line)).toEqual(['p', 'q']);
    expect(cut.lastSeq).toBe(base + 2);
    expect(readLogs(cut.lastSeq).entries.map((e) => e.line)).toEqual(['r']);
  });
});
