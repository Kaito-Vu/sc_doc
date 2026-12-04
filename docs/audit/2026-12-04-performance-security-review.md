# Đánh giá tổng thể Performance & Security (2026-12-04)

Hội đồng 4 chuyên gia (read-only): AppSec, hạ tầng/DevSecOps, hiệu năng backend/DB, hiệu năng frontend.
Ký hiệu: ✅ = đã xác nhận bằng code, ❓ = nghi vấn, cần đo/test. Mọi sửa đổi ưu tiên đặt trong `ee/` hoặc file cấu hình fork-only (Golden Rule).

Chưa rà: CASL/IDOR từng controller, Hocuspocus auth, XSS share/export, import ZIP, SCIM/MFA/API key.

## 1. Bảo mật

| # | Mức | Vấn đề | Nguyên nhân gốc | Phương án |
|---|-----|--------|-----------------|-----------|
| S1 | High ✅ | `/api/metrics/` (dấu `/` cuối hoặc `//`) bypass chặn nginx, endpoint không cần đăng nhập | `main.ts:32` bật `ignoreTrailingSlash`/`ignoreDuplicateSlashes`, nginx chỉ chặn `location = /api/metrics` (`nginx.conf:52`); `metrics.controller.ts` không guard | nginx: `location ~* ^/api/metrics/?$ { return 404; }`. Thêm bearer token (env) ở `ee/metrics` controller + cấu hình Prometheus gửi token |
| S2 | High ❓ | 4 CVE dependency (3 high): `immutable` <4.3.9 (DoS), `dompurify` <3.5.0 (bypass) | Transitive qua excalidraw/sass, posthog-js, mermaid | `pnpm.overrides` ở `package.json` gốc: `immutable >=4.3.9`, `dompurify >=3.5.0`; thêm `pnpm audit --prod --audit-level high` vào CI |
| S3 | Medium ✅ | `POST /api/auth/login/` né `limit_req` nginx (`nginx.conf:35`) | Cùng nguyên nhân S1 (exact match) | Regex `~* ^/api/auth/login/?$` (vẫn còn throttle 10/phút ở app) |
| S4 | Medium ✅ | Audit fallback bị né bằng dấu `/` cuối | `audit-request.interceptor.ts` có `if (path.endsWith('/')) return` | Chuẩn hoá path (`replace(/\/+$/,'')`, gộp `//`) trước khi so khớp, bỏ dòng endsWith |
| S5 | Medium ❓ | `READ_ONLY_PATH` quá rộng (history/members/permissions/token…) có thể bỏ sót hành động ghi | Regex khớp segment bất kỳ | Đổi sang allowlist `METHOD path` đầy đủ, hoặc chỉ khớp segment cuối |
| S6 | Medium ✅ | `/api/client-logs` không throttle: user thường làm tràn ring buffer 2000 dòng, đẩy mất log bảo mật, giả dòng log | Chỉ có `JwtAuthGuard`, ghi nguyên văn context/message/stack | `@Throttle` ~20 req/phút/user trong ee; gắn nhãn/tiền tố cố định; cắt `stack` ~2KB |
| S7 | Medium ✅ | MinIO metrics `public` (`MINIO_PROMETHEUS_AUTH_TYPE`) | Cấu hình tiện lợi | `mcli admin prometheus generate` + `authorization` trong `prometheus.yml` |
| S8 | Medium ✅ | cAdvisor `privileged: true`, mount `/var/run` (có docker.sock), thiếu `no-new-privileges` | Cấu hình mặc định của cAdvisor | Bỏ privileged → `cap_add: SYS_ADMIN` + `/dev/kmsg`, mount docker.sock `:ro` |
| S9 | Medium ✅ | Gateway chỉ HTTP:80, không security header; cổng 8888 bind 0.0.0.0 | `nginx.conf` không có `add_header` | Thêm HSTS/nosniff/Referrer-Policy/frame-ancestors (chừa `/drawio/`); bind `127.0.0.1` nếu có TLS proxy phía trước |
| S10 | Medium ✅ | Mật khẩu root MinIO nằm trong `command` của `silo-init` → lộ ở `docker inspect` | Compose nội suy lúc parse | Truyền qua `environment`, dùng `$$SILO_ROOT_PASSWORD` |
| S11 | Medium ✅ | Không có giới hạn tài nguyên/hardening (mem_limit, pids_limit, cap_drop) | Chưa cấu hình | `mem_limit`+`pids_limit` cho gotenberg, markitdown, docmost, db; `cap_drop: ALL` cho app |
| S12 | Low-Med ✅ | `UNLOCK_EE=true` mặc định trong `.env.example`; `DATABASE_URL` mật khẩu `password`; biến `AWS_S3_ACCESS_KEY_ID` khai báo trùng, nhãn `SEAWEEDFS_*` cũ | Copy-paste mặc định dev | Mặc định `false`/`CHANGE_ME`, kiểm tra `APP_SECRET` ≥32 ký tự lúc boot, dọn biến trùng |
| S13 | Low ✅ | `system-logs` lộ toàn bộ log (PII) cho owner; guard cho phép api_key/oauth | `JwtAuthGuard` không session-only | Dùng decorator session-only sẵn có (`jwt-auth.guard.ts:64`); redact email/token trong `pushLog` |
| S14 | Low ✅ | `GET /api/collab/stats` không guard; `enableCors()` origin `*` | Hành vi upstream | Đảm bảo gateway không route collab; chỉ siết CORS nếu cần (core) |
| S15 | Low ❓ | Image `:latest`/không pin digest; lệch version giữa comment `docker save` và image thực; Actions chưa pin SHA | Chưa pin | Pin digest; sinh danh sách bằng `docker compose config --images` |

Đã ổn: distroless + user 1000, db/redis không expose, Prometheus/Grafana/Silo bind 127.0.0.1, SSRF guard (BlockList), `overrideRequestIp`, SSO state/redirect, JWT kiểm tra session/workspace, attachment CSP + nosniff, audit redact khóa nhạy cảm, SQL tham số hoá.

## 2. Hiệu năng

| # | Mức | Vấn đề | Nguyên nhân gốc | Phương án |
|---|-----|--------|-----------------|-----------|
| P1 | High ❓ | Pool DB chỉ 10 kết nối → request xếp hàng khi collab/queue/audit cạnh tranh | `DATABASE_MAX_POOL` mặc định `'10'` (`environment.service.ts:51`) | Đặt 30–50 qua `.env` (tính theo `max_connections` / số process); tách `collab:prod` |
| P2 | High ❓ | Entry `main` 2,4 MB | lowlight `common` + 10 ngôn ngữ nạp tĩnh (`extensions.ts:135-174`), `import katex` tĩnh (math-block/inline) | Module lowlight lazy trong `ee/`; `import("katex")` động; xác nhận bằng rollup-plugin-visualizer |
| P3 | Medium ✅ | Trang System Logs render 2000 dòng mỗi poll, parse lại mỗi render, poll cả khi tab ẩn | `system-logs.tsx:23,83,92-96,170` | `useVirtualizer`, parse một lần, `React.memo` dòng, dừng poll khi `document.hidden` (hoàn toàn trong ee) |
| P4 | Medium ✅ | `readLogs` mất log khi >500 dòng mới/poll | `slice(-limit)` nhưng `lastSeq` = cuối buffer (`log-buffer.ts:29`) | `lastSeq` = seq dòng cuối trong phần trả về |
| P5 | Medium ❓ | Import/upload đọc cả file vào RAM → OOM với zip lớn | `streamToBuffer` (`ea-import.service.ts:326`), `toBuffer()`, `fs.readFile` mỗi ảnh | Đọc 64KB đầu lấy kích thước ảnh; giới hạn concurrency job import; xử lý zip dạng stream |
| P6 | Medium ✅ | Xóa/di chuyển cây trang: N round-trip tuần tự | `page.service.ts:1447` (`await queue.add` trong loop), `:683` (2 query/trang) | `queue.addBulk`; tính position một lần + `UPDATE … ANY()` (core, cần báo trước) |
| P7 | Medium ❓ | Lọc quyền cây trang O(n×độ sâu) + 10 CTE đệ quy | `page.service.ts:1548`, `page-permission.repo.ts` | `EXPLAIN (ANALYZE, BUFFERS)`; duyệt Map O(n); kiểm tra index `parent_page_id`, `page_permissions(page_id)` |
| P8 | Medium ❓ | Không thấy nén response ở app | Không có `@fastify/compress` | Bật gzip/brotli ở nginx gateway (ưu tiên) |
| P9 | Low-Med ❓ | `useAtom(treeDataAtom)` chỉ ghi/đọc một phần → re-render mọi dòng cây | `space-tree-row.tsx:69` và 4 chỗ khác | `useSetAtom` / `selectAtom` (mỗi file ~1 dòng, core) |
| P10 | Low ✅ | `staleTime: 0` ở access-overview (6 chỗ), api-key; announcement poll | Ghi đè mặc định 5 phút | 30–60s + invalidate sau mutation |
| P11 | Low ✅ | `lowlight.listLanguages().sort()` mỗi render code-block (`code-block-view.tsx:77`) | Tính trong render | Đưa ra module scope / `useMemo` |
| P12 | Low ❓ | BullMQ concurrency mặc định 1; vòng phản hồi log (poll tự sinh log request) | Chưa cấu hình | Đặt concurrency + `removeOnComplete`; loại `/api/system-logs` khỏi pino-http autoLogging |
| P13 | Low ❓ | `vite.config.ts` chỉ một nhóm chunk; vài chỗ ít lazy ảnh | — | Thêm `vendor-tiptap`, `vendor-yjs` (core, hỏi trước) |

Đã ổn: audit/log ghi không chặn request, ring buffer có giới hạn, cây page virtualize, route lazy, mermaid/excalidraw tách chunk, không có sourcemap trong dist, list API có phân trang, search dùng tsvector + trgm.

## 3. Thứ tự đề xuất

1. **Ngay (cấu hình/ee, rủi ro thấp):** S1, S3 (nginx), S4, S6, S13, P3, P4, P1 (env), P8 (nginx gzip).
2. **Tuần này:** S2 (overrides), S7–S12 (compose/.env), P10, P11, P2.
3. **Cần đo trước khi sửa:** P5, P7 (`EXPLAIN`, `log_min_duration_statement=200ms`), P12.
4. **Chạm core, cần xác nhận:** P6, P9, P13, S14 (CORS).

## 4. Trạng thái xử lý (cập nhật sau khi sửa)

**Đã sửa:** S1 (nginx regex + `METRICS_TOKEN` ở `ee/metrics`), S2 (overrides trong `pnpm-workspace.yaml`, audit sạch), S3, S4, S5, S6 (limiter in-memory 20 req/phút), S8, S9, S10, S11, S12, S13, S15 (comment), P1 (`DATABASE_MAX_POOL=30`), P3, P4, P6a/b, P7a, P5 (ảnh import), P9 (`space-tree-row`), P10, P11, P12 (một phần), P13, P2 (KaTeX lazy; `main` 2,4 MB → 2,05 MB).

**Chưa làm / cần bạn quyết:**
- S7 MinIO metrics vẫn `public` (đổi sang jwt cần test stack giám sát).
- S14 CORS `enableCors()` (hành vi upstream).
- P2 lowlight lazy (rủi ro mất highlight), P5 `ea-import` (cần Buffer cho zip), P7 `EXPLAIN` (cần DB thật), P8 (gzip đã có sẵn).
- P9 còn 3 chỗ `useAtom(treeDataAtom)` thực sự đọc giá trị — cần selectAtom.
- P12 loại `/api/system-logs` khỏi pino autoLogging (file core `common/logger/pino.config.ts`); throttler dùng chung cho client-logs (cần sửa core throttle).

**Chưa kiểm chứng chạy thật:** nginx (`nginx -t`), cAdvisor không privileged, gotenberg limit 2g, vitest/eslint client (lỗi môi trường). `page.controller.spec`/`page.controller.update.spec` fail do thiếu provider `PageRepo` trong spec — constructor `PageService` không bị đổi nên không do thay đổi này.
