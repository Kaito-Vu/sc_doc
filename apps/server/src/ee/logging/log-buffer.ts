// In-memory ring buffer of recent log lines, fed from the pino stream in
// log-transport.ts and read by the System log settings page.
// ponytail: per-process memory only — each instance (and the standalone collab
// process) keeps its own buffer and it resets on restart. Read the rotating
// files or a log aggregator if cross-instance history is needed.

export type LogEntry = { seq: number; line: string };

const MAX = Math.max(
  100,
  parseInt(process.env.SYSTEM_LOG_BUFFER_SIZE ?? '', 10) || 2000,
);
const MAX_LINE = 8192;
const entries: LogEntry[] = [];
let seq = 0;

// Best-effort scrub: the buffer is exposed over HTTP to the workspace owner.
function redact(line: string): string {
  return line
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/Bearer\s+[A-Za-z0-9._~+\/=-]+/gi, 'Bearer [redacted]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, '[redacted]');
}

export function pushLog(chunk: unknown): void {
  const text = typeof chunk === 'string' ? chunk : String(chunk);
  for (const line of text.split('\n')) {
    if (!line) continue;
    entries.push({ seq: ++seq, line: redact(line) });
  }
  if (entries.length > MAX) entries.splice(0, entries.length - MAX);
}

/** Entries with seq > after (all buffered ones when after is 0), capped at limit. */
export function readLogs(after = 0, limit = 500): { entries: LogEntry[]; lastSeq: number } {
  const start = entries.findIndex((e) => e.seq > after);
  const rest = start === -1 ? [] : entries.slice(start);
  // Initial load (after=0) shows the newest lines; polling pages forward from the cursor.
  const out = (after > 0 ? rest.slice(0, limit) : rest.slice(-limit))
    .map((e) => (e.line.length > MAX_LINE ? { ...e, line: e.line.slice(0, MAX_LINE) } : e));
  // Cursor = last returned line, not the global seq.
  return { entries: out, lastSeq: out.length ? out[out.length - 1].seq : after };
}
