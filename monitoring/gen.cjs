// Regenerates grafana/dashboards/sc-doc-overview.json:  node monitoring/gen.cjs
const fs = require('fs');
const path = require('path');

let id = 1;
let y = 0;
const ds = { type: 'prometheus', uid: 'prometheus' };

const panel = (title, exprs, o = {}) => ({
  id: id++,
  title,
  type: o.type || 'timeseries',
  datasource: ds,
  gridPos: { x: 0, y: 0, w: 12, h: o.h ?? 8 },
  fieldConfig: { defaults: { unit: o.unit || 'short', ...(o.max ? { min: 0, max: o.max } : {}) }, overrides: [] },
  targets: exprs.map(([expr, legend], i) => ({
    refId: String.fromCharCode(65 + i),
    expr,
    legendFormat: legend || '',
  })),
});

const P = [];
const row = (title) => {
  P.push({ id: id++, type: 'row', title, collapsed: false, gridPos: { x: 0, y: y++, w: 24, h: 1 }, panels: [] });
};
// two panels side by side
const pair = (a, b) => {
  a.gridPos = { ...a.gridPos, x: 0, y };
  b.gridPos = { ...b.gridPos, x: 12, y };
  P.push(a, b);
  y += 8;
};

row('Tổng quan');
const up = (title, job) => ({
  ...panel(title, [[`probe_success{job="${job}"}`, '{{instance}}']], { type: 'stat', h: 6 }),
});
pair(up('Dịch vụ HTTP (1 = up)', 'probe-http'), up('Kết nối TCP (1 = up)', 'probe-tcp'));
y -= 2;

const q = (p, by = 'le') =>
  `histogram_quantile(${p}, sum by (${by}) (rate(http_request_duration_seconds_bucket[5m])))`;

row('Ứng dụng (Docmost)');
pair(
  panel('Request/s theo status', [['sum by (status) (rate(http_request_duration_seconds_count[5m]))', '{{status}}']], { unit: 'reqps' }),
  panel('Latency p50/p95/p99', [[q(0.5), 'p50'], [q(0.95), 'p95'], [q(0.99), 'p99']], { unit: 's' }),
);
pair(
  panel('Tỉ lệ lỗi 5xx', [['sum(rate(http_request_duration_seconds_count{status=~"5.."}[5m])) / sum(rate(http_request_duration_seconds_count[5m]))', '5xx']], { unit: 'percentunit' }),
  panel('Top route chậm (p95)', [[`topk(10, ${q(0.95, 'le, route')})`, '{{route}}']], { unit: 's' }),
);
pair(
  panel('Node.js heap & RSS', [['nodejs_heap_size_used_bytes{job="docmost"}', 'heap used'], ['process_resident_memory_bytes{job="docmost"}', 'RSS']], { unit: 'bytes' }),
  panel('Event loop lag p99 (s) & CPU cores', [['nodejs_eventloop_lag_p99_seconds{job="docmost"}', 'event loop p99'], ['rate(process_cpu_seconds_total{job="docmost"}[5m])', 'CPU cores']]),
);

const fs_ = 'fstype!~"tmpfs|overlay|squashfs"';
row('Server (host)');
pair(
  panel('CPU %', [['100 - avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100', 'cpu']], { unit: 'percent', max: 100 }),
  panel('RAM %', [['100 * (1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)', 'ram']], { unit: 'percent', max: 100 }),
);
pair(
  panel('Disk dùng %', [[`100 - 100 * node_filesystem_avail_bytes{${fs_}} / node_filesystem_size_bytes{${fs_}}`, '{{mountpoint}}']], { unit: 'percent', max: 100 }),
  panel('Load average', [['node_load1', '1m'], ['node_load5', '5m'], ['node_load15', '15m']]),
);
pair(
  panel('Disk I/O', [['sum(rate(node_disk_read_bytes_total[5m]))', 'read'], ['sum(rate(node_disk_written_bytes_total[5m]))', 'write']], { unit: 'Bps' }),
  panel('Uptime', [['time() - node_boot_time_seconds', 'uptime']], { unit: 's' }),
);

const dev = 'device!~"lo|veth.*|br-.*|docker.*"';
row('Network');
pair(
  panel('Băng thông host', [[`sum(rate(node_network_receive_bytes_total{${dev}}[5m]))`, 'rx'], [`sum(rate(node_network_transmit_bytes_total{${dev}}[5m]))`, 'tx']], { unit: 'Bps' }),
  panel('Lỗi / drop gói tin', [['sum(rate(node_network_receive_errs_total[5m]))', 'rx err'], ['sum(rate(node_network_transmit_errs_total[5m]))', 'tx err'], ['sum(rate(node_network_receive_drop_total[5m]))', 'rx drop']]),
);
pair(
  panel('Thời gian probe HTTP', [['probe_duration_seconds{job="probe-http"}', '{{instance}}']], { unit: 's' }),
  panel('Thời gian probe TCP', [['probe_duration_seconds{job="probe-tcp"}', '{{instance}}']], { unit: 's' }),
);
pair(
  panel('TCP connections (host)', [['node_netstat_Tcp_CurrEstab', 'established'], ['node_sockstat_TCP_tw', 'time_wait']]),
  panel('HTTP status code (probe)', [['probe_http_status_code', '{{instance}}']]),
);

const c = 'container_label_com_docker_compose_service';
const by = (expr) => `sum by (${c}) (${expr}{${c}!=""})`;
row('Docker containers');
pair(
  panel('CPU theo container', [[`sum by (${c}) (rate(container_cpu_usage_seconds_total{${c}!=""}[5m]))`, `{{${c}}}`]], { unit: 'percentunit' }),
  panel('RAM theo container', [[by('container_memory_working_set_bytes'), `{{${c}}}`]], { unit: 'bytes' }),
);
pair(
  panel('Network rx theo container', [[`sum by (${c}) (rate(container_network_receive_bytes_total{${c}!=""}[5m]))`, `{{${c}}}`]], { unit: 'Bps' }),
  panel('Network tx theo container', [[`sum by (${c}) (rate(container_network_transmit_bytes_total{${c}!=""}[5m]))`, `{{${c}}}`]], { unit: 'Bps' }),
);
pair(
  panel('Số container đang chạy', [[`count(container_last_seen{${c}!=""})`, 'containers']]),
  panel('Tuổi container (restart = tụt về 0)', [[`time() - container_start_time_seconds{${c}!=""}`, `{{${c}}}`]], { unit: 's' }),
);

row('PostgreSQL');
pair(
  panel('Connections', [['sum(pg_stat_activity_count)', 'active'], ['pg_settings_max_connections', 'max']]),
  panel('Giao dịch/s', [['sum(rate(pg_stat_database_xact_commit[5m]))', 'commit/s'], ['sum(rate(pg_stat_database_xact_rollback[5m]))', 'rollback/s']]),
);
pair(
  panel('Kích thước DB', [['pg_database_size_bytes', '{{datname}}']], { unit: 'bytes' }),
  panel('Cache hit ratio', [['sum(rate(pg_stat_database_blks_hit[5m])) / (sum(rate(pg_stat_database_blks_hit[5m])) + sum(rate(pg_stat_database_blks_read[5m])))', 'hit']], { unit: 'percentunit' }),
);

pair(
  panel('Locks & deadlocks', [['sum by (mode) (pg_locks_count)', 'lock {{mode}}'], ['sum(rate(pg_stat_database_deadlocks[5m]))', 'deadlocks/s']]),
  panel('Replication lag / dead tuples', [['sum(pg_stat_user_tables_n_dead_tup)', 'dead tuples'], ['pg_stat_database_numbackends', 'backends {{datname}}']]),
);

row('Redis');
pair(
  panel('Bộ nhớ Redis', [['redis_memory_used_bytes', 'used'], ['redis_memory_max_bytes', 'max']], { unit: 'bytes' }),
  panel('Ops/s & clients', [['rate(redis_commands_processed_total[5m])', 'ops/s'], ['redis_connected_clients', 'clients']]),
);
pair(
  panel('Hit / miss keyspace', [['rate(redis_keyspace_hits_total[5m])', 'hits/s'], ['rate(redis_keyspace_misses_total[5m])', 'misses/s'], ['rate(redis_evicted_keys_total[5m])', 'evicted/s']]),
  panel('Số key & key hết hạn', [['sum(redis_db_keys)', 'keys'], ['rate(redis_expired_keys_total[5m])', 'expired/s']]),
);

row('Silo (S3 / MinIO)');
pair(
  panel('Dung lượng lưu trữ', [['minio_cluster_capacity_usable_total_bytes', 'tổng'], ['minio_cluster_capacity_usable_free_bytes', 'trống'], ['minio_bucket_usage_total_bytes', 'bucket {{bucket}}']], { unit: 'bytes' }),
  panel('S3 request/s theo API', [['sum by (api) (rate(minio_s3_requests_total[5m]))', '{{api}}'], ['sum(rate(minio_s3_requests_errors_total[5m]))', 'errors']], { unit: 'reqps' }),
);
pair(
  panel('Traffic S3', [['sum(rate(minio_s3_traffic_received_bytes[5m]))', 'in'], ['sum(rate(minio_s3_traffic_sent_bytes[5m]))', 'out']], { unit: 'Bps' }),
  panel('Disk online / offline', [['minio_cluster_disk_online_total', 'online'], ['minio_cluster_disk_offline_total', 'offline']]),
);

row('Gotenberg');
pair(
  panel('Gotenberg request/s', [['sum(rate(gotenberg_chromium_requests_total[5m]))', 'chromium'], ['sum(rate(gotenberg_libreoffice_requests_total[5m]))', 'libreoffice']], { unit: 'reqps' }),
  panel('Gotenberg hàng đợi', [['gotenberg_chromium_requests_queue_size', 'chromium queue'], ['gotenberg_chromium_restarts_count', 'chromium restarts']]),
);

const dash = {
  uid: 'sc-doc-overview',
  title: 'SC Doc - Toàn hệ thống',
  tags: ['sc_doc'],
  timezone: 'browser',
  schemaVersion: 39,
  version: 1,
  refresh: '30s',
  time: { from: 'now-3h', to: 'now' },
  templating: { list: [] },
  panels: P,
};
fs.mkdirSync(path.join(__dirname, 'grafana/dashboards'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'grafana/dashboards/sc-doc-overview.json'), JSON.stringify(dash, null, 1));
console.log('panels', P.length);
