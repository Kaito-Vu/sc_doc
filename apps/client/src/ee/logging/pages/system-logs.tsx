import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  Badge,
  Button,
  Code,
  Group,
  ScrollArea,
  Select,
  Switch,
  Text,
  TextInput,
} from "@mantine/core";
import { useLocalStorage } from "@mantine/hooks";
import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import api from "@/lib/api-client";
import SettingsTitle from "@/components/settings/settings-title.tsx";
import { getAppName } from "@/lib/config.ts";

type RawEntry = { seq: number; line: string };
type LogResponse = { entries: RawEntry[]; lastSeq: number };
type Parsed = ReturnType<typeof parse>;
// Parsed once on receipt, never in render.
type LogEntry = RawEntry & { p: Parsed; lower: string };

const MAX_LINES = 2000;
const INTERVALS = ["1000", "2000", "5000", "10000", "30000", "0"];
const LEVEL_COLORS: Record<string, string> = {
  fatal: "red",
  error: "red",
  warn: "yellow",
  info: "blue",
  debug: "gray",
  trace: "gray",
};

async function fetchLogs(after: number): Promise<LogResponse> {
  const req = await api.post<LogResponse>("/system-logs", { after });
  return req.data;
}

function parse(line: string) {
  try {
    const o = JSON.parse(line);
    const err = o.err?.stack ?? o.stack ?? o.trace;
    return {
      time: typeof o.time === "string" ? o.time : new Date(o.time).toISOString(),
      level: String(o.level ?? ""),
      context: o.context as string | undefined,
      msg: [o.msg, err].filter(Boolean).join("\n"),
    };
  } catch {
    return { time: "", level: "", context: undefined, msg: line };
  }
}

const LogRow = memo(function LogRow({ p }: { p: Parsed }) {
  return (
    <div style={{ whiteSpace: "pre-wrap" }}>
      <Text span c="dimmed" inherit>
        {p.time}{" "}
      </Text>
      {p.level && (
        <Badge
          size="xs"
          radius="sm"
          variant="light"
          color={LEVEL_COLORS[p.level] ?? "gray"}
          mr={6}
        >
          {p.level}
        </Badge>
      )}
      {p.context && (
        <Text span c="teal" inherit>
          [{p.context}]{" "}
        </Text>
      )}
      {p.msg}
    </div>
  );
});

export default function SystemLogs() {
  const { t } = useTranslation();
  const [intervalMs, setIntervalMs] = useLocalStorage({
    key: "system-logs-interval",
    defaultValue: "2000",
  });
  const [autoScroll, setAutoScroll] = useState(true);
  const [filter, setFilter] = useState("");
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const cursor = useRef(0);
  const viewport = useRef<HTMLDivElement>(null);

  const inFlight = useRef(false);

  const poll = async () => {
    if (inFlight.current || document.hidden) return;
    inFlight.current = true;
    try {
      const res = await fetchLogs(cursor.current);
      // Server restarted: its sequence reset below our cursor, start over.
      if (res.lastSeq < cursor.current) {
        cursor.current = 0;
        setEntries([]);
        return;
      }
      cursor.current = res.lastSeq;
      setError(null);
      if (res.entries.length) {
        const parsed = res.entries.map((e) => ({
          ...e,
          p: parse(e.line),
          lower: e.line.toLowerCase(),
        }));
        setEntries((prev) => [...prev, ...parsed].slice(-MAX_LINES));
      }
    } catch (e: any) {
      setError(e?.response?.data?.message ?? e?.message ?? "Error");
    } finally {
      inFlight.current = false;
    }
  };

  useEffect(() => {
    poll();
    const ms = Number(intervalMs);
    if (!ms) return;
    const id = setInterval(poll, ms);
    const onVisible = () => !document.hidden && poll();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [intervalMs]);

  const needle = filter.trim().toLowerCase();
  const visible = useMemo(
    () => (needle ? entries.filter((e) => e.lower.includes(needle)) : entries),
    [entries, needle],
  );

  const virtualizer = useVirtualizer({
    count: visible.length,
    getScrollElement: () => viewport.current,
    estimateSize: () => 20,
    overscan: 20,
  });

  useEffect(() => {
    if (autoScroll && visible.length) {
      virtualizer.scrollToIndex(visible.length - 1, { align: "end" });
    }
  }, [visible, autoScroll]);

  return (
    <>
      <Helmet>
        <title>
          {t("System logs")} - {getAppName()}
        </title>
      </Helmet>
      <SettingsTitle title={t("System logs")} />

      <Group mb="sm" align="flex-end">
        <Select
          label={t("Refresh interval")}
          w={150}
          allowDeselect={false}
          value={intervalMs}
          onChange={(v) => v && setIntervalMs(v)}
          data={INTERVALS.map((v) => ({
            value: v,
            label: v === "0" ? t("Paused") : `${Number(v) / 1000}s`,
          }))}
        />
        <TextInput
          label={t("Filter")}
          placeholder={t("Search")}
          value={filter}
          onChange={(e) => setFilter(e.currentTarget.value)}
          style={{ flex: 1 }}
        />
        <Button variant="default" onClick={poll}>
          {t("Refresh")}
        </Button>
        <Button variant="default" onClick={() => setEntries([])}>
          {t("Clear")}
        </Button>
        <Switch
          label={t("Auto-scroll")}
          checked={autoScroll}
          onChange={(e) => setAutoScroll(e.currentTarget.checked)}
          mb={8}
        />
      </Group>

      {error && (
        <Text c="red" size="sm" mb="xs">
          {error}
        </Text>
      )}

      <ScrollArea
        h="calc(100vh - 260px)"
        viewportRef={viewport}
        type="auto"
        style={{
          border: "1px solid var(--mantine-color-default-border)",
          borderRadius: "var(--mantine-radius-sm)",
        }}
      >
        <Code block style={{ background: "transparent", fontSize: 12 }}>
          {visible.length === 0 && t("No logs yet")}
          <div
            style={{ height: virtualizer.getTotalSize(), position: "relative" }}
          >
            {virtualizer.getVirtualItems().map((v) => (
              <div
                key={visible[v.index].seq}
                data-index={v.index}
                ref={virtualizer.measureElement}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  transform: `translateY(${v.start}px)`,
                }}
              >
                <LogRow p={visible[v.index].p} />
              </div>
            ))}
          </div>
        </Code>
      </ScrollArea>
      <Text size="xs" c="dimmed" mt={4}>
        {t("Showing the last {{count}} lines kept in server memory", {
          count: visible.length,
        })}
      </Text>
    </>
  );
}
