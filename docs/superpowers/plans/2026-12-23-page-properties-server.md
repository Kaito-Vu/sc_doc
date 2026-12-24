# Page Properties Server Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Viết module server cho page properties trong `ee/` để giao diện upstream đã có chạy được.

**Architecture:** Module mới `apps/server/src/ee/page-properties/` phục vụ `POST /pages/properties*` và hiện thực `PagePropertyReader` mà core đã chừa sẵn. Bảng `page_properties`, việc sao chép khi duplicate trang và client đã có, không sửa.

**Tech Stack:** NestJS, Kysely, class-validator, Jest.

**Spec:** không có tài liệu spec. Hợp đồng là code client: `apps/client/src/ee/page-properties/` (`page-property-query.ts`, `page-property.types.ts`, `page-properties-panel.test.tsx`) và `apps/client/src/ee/base/components/property/conversion-warning.ts`.

## Global Constraints

- Chỉ viết trong `apps/server/src/ee/`. File core duy nhất được sửa: `integrations/environment/license-check.service.ts` (hoàn lại bộ lọc đã thêm).
- Không thêm dependency, không thêm migration.
- Loại tự tạo: `text, longText, number, status, select, multiSelect, date, person, checkbox, url, email`. Loại hệ thống: `SYSTEM_PAGE_PROPERTY_TYPES` trong `core/page/page-property.constants.ts`.
- Giới hạn: tên 255, tên lựa chọn 64, unit 64, text 1000, longText 25000, url 2048, email 320.
- Không xem được trang: từ chối đọc (`validateCanViewWithPermissions`, `skipCache: true`). Không sửa được: từ chối ghi (`validateCanEdit`). Trang khác workspace, đã xoá hoặc là base: 404.
- Sai `expectedSchemaVersion` hoặc giá trị kỳ vọng: `ConflictException` (409). Trùng tên (không phân biệt hoa thường, đã trim): 409.
- Mọi thao tác ghi chạy trong một transaction, khoá dòng `for update`.

## Ngoài phạm vi

- So sánh thuộc tính khi xác minh trang (`/pages/properties/verification-changes`, `verified_properties`, `rejected_properties`). Làm sau, trên nền `ee/page-verification/page-verification-changes.service.ts`, thành kế hoạch riêng.
- Thuộc tính trên trang chia sẻ công khai (`resolvePublicFeatures` đã loại).
- Thuộc tính trong PDF xuất từ server.

## Review Focus

- Hai người sửa cùng một giá trị: người sau nhận 409, không ghi đè (Task 4).
- `multiSelect` chọn dồn dập: `selectionChanges` cộng trên giá trị hiện tại, không mất lựa chọn (Task 4).
- Người dùng workspace khác hoặc đã xoá trong `person`: từ chối khi ghi, không lộ tên khi đọc (Task 2, 4).
- Người chỉ có quyền xem gọi API ghi: bị từ chối (Task 3, 4).
- Đổi loại làm mất dữ liệu: kết quả đúng như cảnh báo client đã hiện (Task 1).

## File Structure

Tất cả dưới `apps/server/src/ee/page-properties/`:

| File | Việc |
|---|---|
| `page-property-value.ts` | hàm thuần: kiểm tra, chuẩn hoá, chuyển kiểu |
| `page-properties.repo.ts` | truy vấn `page_properties` và dữ liệu cho loại hệ thống |
| `page-properties.service.ts` | quyền, transaction, sự kiện |
| `dto/page-properties.dto.ts`, `page-properties.controller.ts` | HTTP |
| `page-properties.module.ts` | đăng ký, `@Global` |

Test đặt cạnh file (`*.spec.ts`). Lệnh chạy chung: `pnpm --filter ./apps/server exec jest src/ee/page-properties`.

---

### Task 1: Giá trị và chuyển kiểu

**Files:** Create `page-property-value.ts`, `page-property-value.spec.ts`

**Interfaces (Produces):**
- `type CustomType` = 11 loại tự tạo
- `parseValue(type: CustomType, typeOptions: any, value: unknown): unknown` (ném `BadRequestException`; `null` luôn hợp lệ)
- `normalizeValue(type: string, value: unknown): unknown` (checkbox `null` thành `false`; multiSelect `[]` thành `null`, khớp `storedPagePropertyValue`)
- `convertValue(from: CustomType, to: CustomType, value: unknown, ctx: { fromOptions: any; toOptions: any; personNames: Map<string,string>; timeZone?: string }): unknown`

Dạng lưu: date `{ start, end? }` (chuỗi ISO); person là id, hoặc mảng id khi `allowMultiple`; select/status là id lựa chọn; multiSelect là mảng id.

- [ ] **Step 1: Viết test fail**

```ts
expect(() => parseValue('text', {}, 'x'.repeat(1001))).toThrow();
expect(() => parseValue('url', {}, 'javascript:alert(1)')).toThrow();
expect(() => parseValue('select', { choices: [] }, 'nope')).toThrow();
expect(normalizeValue('checkbox', null)).toBe(false);
expect(normalizeValue('multiSelect', [])).toBeNull();
const opts = { choices: [{ id: 'a', name: 'Docs' }, { id: 'b', name: 'Ops' }] };
const ctx = { fromOptions: opts, toOptions: opts, personNames: new Map() };
expect(convertValue('multiSelect', 'text', ['a', 'b'], ctx)).toBe('Docs, Ops');
expect(convertValue('multiSelect', 'select', ['b', 'a'], ctx)).toBe('b');
expect(convertValue('select', 'multiSelect', 'a', ctx)).toEqual(['a']);
expect(convertValue('text', 'select', 'docs', ctx)).toBe('a');
expect(convertValue('text', 'number', 'abc', ctx)).toBeNull();
expect(convertValue('date', 'number', { start: '2026-01-01' }, ctx)).toBeNull();
expect(convertValue('text', 'checkbox', 'yes', ctx)).toBe(true);
```

- [ ] **Step 2:** Chạy lệnh test, mong đợi FAIL (chưa có module).
- [ ] **Step 3:** Viết ba hàm. Quy tắc chuyển kiểu lấy theo từng nhánh của `conversion-warning.ts`; url chỉ nhận `http:`/`https:`.
- [ ] **Step 4:** Chạy lại, mong đợi PASS.
- [ ] **Step 5:** Commit `feat(ee): page property value rules`.

### Task 2: Đọc danh sách

**Files:** Create `page-properties.repo.ts`, `page-properties.service.ts`, `page-properties.service.spec.ts`

**Interfaces (Produces):**
- `PagePropertiesService extends PagePropertyReader`, `list(dto: { pageId: string; propertyIds?: string[] }, user: User)` trả `{ properties: PageProperty[]; permissions: { canEdit, hasRestriction } }`
- `PageProperty` theo `core/page/page-property-reader.ts`: `scope: 'page'`, `isPrimary: false`, `people?`
- Repo: `findByPage(pageId, workspaceId, opts?: { ids?: string[]; trx?; forUpdate?: boolean })`

Giá trị loại hệ thống tính lúc đọc, không lấy cột `value`: `verificationStatus` dùng hàm trạng thái trong `core/page/verification/page-verification-status.utils.ts`; `pageLabels` là `[{id,name}]`; `pageCreator` là `{id,name,avatarUrl}`.

- [ ] **Step 1: Viết test fail** (repo và `PageAccessService` là mock):
  - `returns properties ordered by position with scope page`
  - `filters by propertyIds`
  - `computes pageCreator from the page, ignoring stored value`
  - `hydrates people only for users of the same workspace`
  - `throws NotFoundException for a base page, a deleted page or another workspace`
  - `does not query properties when view access is refused`
- [ ] **Step 2:** Chạy, mong đợi FAIL.
- [ ] **Step 3:** Viết repo và `list`.
- [ ] **Step 4:** Chạy, mong đợi PASS.
- [ ] **Step 5:** Commit `feat(ee): read page properties`.

### Task 3: Định nghĩa thuộc tính

**Files:** Modify `page-properties.service.ts`, `.repo.ts`, `.service.spec.ts`

**Interfaces:**
- Consumes: `convertValue`, `list`
- Produces:
  - `create(dto, user): Promise<PageProperty>`
  - `update(dto, user): Promise<PageProperty>`
  - `delete(dto, user): Promise<void>`
  - `reorder(dto, user): Promise<{ id; position; schemaVersion }>`
  - private `afterWrite(page, userId, propertyIds?: string[])`

Quyết định:
- `id` = `randomBytes(8).toString('hex')`; `position` = `generateJitteredKeyBetween(last, null)`.
- Loại hệ thống: mỗi loại tối đa một trên trang (409), tên `Verification status`, `Page labels`, `Page creator`; không đổi tên hay đổi loại.
- `update`: khoá `typeOptions` có giá trị `null` thì xoá khoá đó; đổi tên, loại hoặc options thì `schemaVersion + 1`. `reorder` không tăng.
- `afterWrite`: `wsService.emitPageEvent(spaceId, pageId, { operation: 'pagePropertiesChanged', pageId, propertyIds })`; `propertyIds` chỉ gửi khi đổi giá trị.
- Trang đã xác minh: trong cùng transaction gọi `PageVerificationInvalidationService.invalidateForEdit`, sau commit gọi `notifyInvalidated(result, user.id, 'properties')`. Áp dụng cho mọi thay đổi trừ `reorder` và loại hệ thống.

- [ ] **Step 1: Viết test fail:**
  - `rejects a duplicate name ignoring case and spaces` (409)
  - `rejects a second property of the same system type` (409)
  - `rejects a stale schemaVersion or expectedValue on update and delete` (409, không ghi)
  - `converts the value and bumps schemaVersion on type change`
  - `removes typeOptions keys set to null`
  - `refuses writes without edit access`
  - `invalidates verification after a definition change but not after reorder`
- [ ] **Step 2:** Chạy, mong đợi FAIL.
- [ ] **Step 3:** Viết bốn hàm và `afterWrite`.
- [ ] **Step 4:** Chạy, mong đợi PASS.
- [ ] **Step 5:** Commit `feat(ee): manage page property definitions`.

### Task 4: Ghi giá trị

**Files:** Modify `page-properties.service.ts`, `.service.spec.ts`

**Interfaces:**
- Consumes: `parseValue`, `normalizeValue`, `afterWrite`
- Produces: `updateValues(dto: { pageId; expectedSchemaVersions: Record<string,number>; values?; expectedValues?; selectionChanges?: Record<string, Record<string, boolean>> }, user): Promise<PageProperty[]>`

Phải có đúng một trong `values` hoặc `selectionChanges`. So sánh `expectedValues` sau `normalizeValue`, so sâu. `selectionChanges` chỉ cho `multiSelect` và `person` nhiều người; không cần `expectedValues`. Một mục lỗi thì không ghi mục nào.

- [ ] **Step 1: Viết test fail:**
  - `writes values when expected values match`
  - `rejects a stale expected value with 409 and writes nothing`
  - `adds and removes selections on top of the current value` (hiện `['a']`, thay đổi `{b:true, a:false}`, kết quả `['b']`)
  - `rejects a person outside the workspace`
  - `rejects system properties`
  - `refuses writes without edit access`
- [ ] **Step 2:** Chạy, mong đợi FAIL.
- [ ] **Step 3:** Viết `updateValues`.
- [ ] **Step 4:** Chạy, mong đợi PASS.
- [ ] **Step 5:** Commit `feat(ee): update page property values`.

### Task 5: HTTP, đăng ký, bật tính năng

**Files:**
- Create `dto/page-properties.dto.ts`, `page-properties.controller.ts`, `page-properties.module.ts`
- Modify `apps/server/src/ee/ee.module.ts`, `apps/server/src/integrations/environment/license-check.service.ts`

**Interfaces:** Consumes service của Task 2 đến 4.

Route dưới `@Controller('pages/properties')`, `JwtAuthGuard`, `@RequireFeature(Feature.PAGE_PROPERTIES)`, `HttpCode 200`: `''`, `create`, `update`, `delete`, `reorder`, `values/update`. Mọi trường DTO phải có decorator vì `ValidationPipe` chạy `whitelist: true`.

Module `@Global()`, provide `{ provide: PagePropertyReader, useExisting: PagePropertiesService }` và export token đó. Thiếu `@Global` thì `@Optional()` trong `PageService` nhận `undefined` mà không báo lỗi.

- [ ] **Step 1:** Viết DTO, controller, module; thêm vào `ee.module.ts`.
- [ ] **Step 2:** Trong `license-check.service.ts` trả lại `const ALL_EE_FEATURES = Object.values(Feature);`.
- [ ] **Step 3:** `pnpm server:build` và lệnh test. Mong đợi build sạch, test PASS.
- [ ] **Step 4:** Chạy `pnpm dev`, trên một trang: thêm mỗi loại một thuộc tính, sửa giá trị, đổi loại, kéo sắp xếp, mở tab thứ hai xem cập nhật, duplicate trang, đăng nhập tài khoản chỉ xem. `POST /api/pages/info` phải trả `properties`.
- [ ] **Step 5:** Commit `feat(ee): enable page properties`.
