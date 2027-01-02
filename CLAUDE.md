# CLAUDE.md — Orpheus Edge

Rules for any Claude session working in this repository. Orpheus Edge is the web UI that Talos
serves on a gateway. Talos is a separate repository and owns the API.

## Git and PRs

- Work only on a feature branch. Do not merge, do not rebase onto main, do not push main or tags.
- There is no CI and no commit hook. The gates below run only when you run them.
- PRs are opened as draft and stay draft. Do not merge. Do not resolve review comments; the
  operator resolves them.
- After pushing, report `git ls-remote` for the branch.

## How work is run

- Implementation prompts start with a read-only STEP1 scan. Stop after STEP1 and report; do not
  start STEP2 until told.
- Stay inside the prompt's Scope. Anything outside it, including problems you find, is reported,
  not fixed.
- When a prompt's premise does not match the code, stop and report the mismatch with file:line
  evidence. Do not build on the premise.

## Gates

Run all of them, in this order:

| Gate       | Command                                                                           |
| ---------- | --------------------------------------------------------------------------------- |
| Install    | `npm ci`                                                                          |
| Types      | `npm run type-check`                                                              |
| Lint       | `npm run lint:check`                                                              |
| Format     | `npm run format:check`                                                            |
| Unit       | `npm run test:unit -- --run`                                                      |
| Build      | `npm run build`                                                                   |
| End to end | `CI=1 PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:e2e -- --trace off` |

- Do not run `npm install`, and do not change `package.json` or `package-lock.json` unless the
  prompt says so. If a package is missing, stop and report.
- A bare `vue-tsc` without `--build` checks zero files and exits 0; its exit code is not evidence.
- `npm run test:unit` without `-- --run` stays in watch mode.
- `npm run lint` and `npm run format` rewrite files. The gates are the `:check` scripts.
- Lint reports warnings and exits 0. Do not add warnings. `eslint-suppressions.json` holds the
  accepted errors: do not add entries or raise a count. When a file in it is deleted, moved or
  cleaned up, update its entry in the same change.
- With `CI=1` the end-to-end tests run headless against the preview server, which serves `dist`:
  build first, or they test an old build. Without `CI` they need a display and start the dev
  server. `PW_CHROMIUM_PATH` selects a Chromium that is already installed; the path above is the
  one in a Claude cloud session. Where Playwright's own Chromium is installed, leave it out.
- The end-to-end tests answer every `/api` request themselves. They need no Talos.
- Every report states passed and failed counts for files and tests.

## Tests

- Unit specs are `__tests__/*.test.ts` beside the code. End-to-end specs are `e2e/*.spec.ts` and
  run at three widths: 390, 820 and 1366.
- New specs go in new files. Do not add tests to a spec file over 800 lines.
- A spec that needs a fake backend mocks `@/api/client`, never `axios`.
- `src/test-utils/setupI18n.ts` gives every mount the real i18n plugin and resets the language
  after each test. Assert on the locale message, not on a copied string.
- `src/api/__tests__/requests.test.ts` lists the method, URL, timeout and body of every endpoint. A
  new or changed endpoint changes its row.
- Specs that read source files (`src/__tests__/networkBoundary.test.ts`,
  `src/i18n/__tests__/localeKeys.test.ts`, `src/i18n/__tests__/hardCodedChinese.test.ts`) lock
  repository conventions. When one fails, change the code to meet the convention; do not loosen
  the lock. If the prompt's change genuinely conflicts with a lock, stop and report.
- Do not modify or delete existing tests to make them pass unless the prompt asks for it. When
  the prompt requires a test change, state the reason in the report.

## Architecture

| Directory          | Role                                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------- |
| `src/views/`       | Route views                                                                                             |
| `src/components/`  | SFCs by feature                                                                                         |
| `src/composables/` | `use*` composition functions                                                                            |
| `src/stores/`      | Pinia stores                                                                                            |
| `src/api/`         | `client.ts` (the axios instance), `errors.ts`, and one endpoint object per resource                     |
| `src/services/`    | `liveSocket.ts` (the reconnecting WebSocket) and `pendingWrites.ts` (writes that wait for their result) |
| `src/utils/`       | Pure helpers and the browser logger                                                                     |
| `src/types/`       | Types shared by several modules                                                                         |

- Every HTTP request goes through an endpoint object (`devicesApi`, `wifiApi`, …) in `src/api`.
  Stores, views, components and composables call those objects.
- `axios` is imported, and the instance from `src/api/client.ts` is used, only inside `src/api`.
  Code that has to tell an HTTP failure from another error imports from `src/api/errors.ts`.
- An endpoint object sends the request and returns the response body. It does not show messages.
- `src/api` and `src/services` do not import components, views or stores. Stores do not import
  components or views. Composables do not import components.
- The one URL that does not go through axios is the config export link
  (`configIoApi.exportUrl`), which carries the `/api` prefix itself.
- `LiveSocketClient` in `src/services/liveSocket.ts` is the only code that opens a WebSocket. It
  owns the retries: 8 attempts, 1 s doubling to 15 s, ±25 % jitter. It has two instances: the
  dashboard's in `src/stores/websocket.ts` and the monitoring page's in
  `src/composables/useWebSocket.ts`. They are two connections, because Talos has one URL per
  stream and no subscribe message.
- Parsing and storing messages stays with the two callers. A caller calls `markHealthy()` on a
  message that proves the connection works, never when the socket opens. Only that call and an
  explicit connect reset the retry counter.
- A condition that a retry does not change (a refused subscription, a device Talos reports as
  offline or unknown) ends in `failed`, without a retry. Leaving the page that uses a connection
  disconnects it, in any state.
- Talos computes and decides; Edge selects and displays. Where the UI mirrors a Talos rule, a
  code comment names the Talos source of that rule.
- There is no login and no token.

## The mimic copy

`src/mimic-core/` is the mimic of Orpheus. `scripts/mimicSync.ts` writes the whole folder:

```bash
npm run mimic:sync -- <orpheus checkout> <tag or commit>
```

- Never edit a file in `src/mimic-core/`. Change the mimic in Orpheus and run the script again.
- The script reads the commit, not the working tree, and changes only the import paths. It leaves
  out one rule of `theme.css` (`DROPPED_RULE` in `scripts/mimicSync/styles.ts`) and the messages
  that Edge already has.
- `source.json` names the commit, the version tag (`null`: the commit has none) and a checksum for
  each file.
- The folder is outside lint, format, `hardCodedChinese.test.ts` and `localeKeys.test.ts`. In their
  place, the script stops, and leaves the old copy as it was, on: an import it does not know or that
  leaves the copy, a package that Edge does not have, a message that is missing in one language or
  differs from Edge's, and a style that reaches elements outside the mimic.
- `npm run type-check` checks the folder in its own project, `tsconfig.mimic.json`, which allows
  unchecked index access and ES2022, as Orpheus does. `tsconfig.app.json` and
  `tsconfig.vitest.json` refer to it.

## Requests

- `client.ts` sets the `/api` prefix, a 10 s timeout and JSON. Paths in endpoint objects do not
  repeat the prefix.
- Reads use the default timeout unless the endpoint is known to be slower. A write that must not
  be abandoned sets `timeout: 0`, because a write that timed out may still have been applied.
  The parameter, provisioning and MQTT writes use the default; the Wi-Fi calls set their own.
- The client logs failures to the console and rejects. It shows nothing. The caller shows its own
  error. `skipErrorLog: true` turns the log off for a request that is expected to fail, such as
  the poll during a Talos restart.
- A `FormData` body needs an explicit `Content-Type: multipart/form-data`. Under the client's JSON
  default, axios would turn it into JSON.
- Some Talos endpoints answer HTTP 200 with a `status` other than `success`. Endpoint methods for
  those call `assertBodyStatusSucceeded`; do not leave that check to the caller. The exception is
  `wifiApi.connect`: Talos can answer it with 200 and `status: "error"`, and it returns that body
  unchecked. Its caller reads `accepted`.

## Wire names

- Types that mirror backend JSON keep the backend's snake_case field names (`device_id`,
  `slave_id`). Do not rename them.
- Frontend-owned types use camelCase. Frontend-owned `localStorage` keys are contracts once
  stored: do not rename them.

## TypeScript

- `strict` is on. In production code, do not add `any`, non-null `!`, `@ts-ignore`, `@ts-nocheck`
  or `eslint-disable`. `src/api/client.ts` has the one `eslint-disable`: axios's own type
  declaration forces it.
- Do not add an `as` cast to make a type error go away; narrow with a type guard. `as const` is
  fine.
- Closed sets of values are union types or `as const` objects. Do not add TypeScript `enum`s.
  A `switch` or branch over a closed set names every member and ends in a `never` check, or uses
  a `Record<Union, …>` table. No `else` that silently means "the remaining case".
- When a field can be `null`, the type's comment says what `null` means to the reader.
- Existing `any`, `as`, `!` and the enums in `types/parameter.ts` and `utils/logger.ts` are legacy
  code: do not add more, and do not rewrite them outside the prompt's Scope.

## Vue

- Components use `<script setup lang="ts">` with typed `defineProps<...>()` and
  `defineEmits<...>()`. Props are not mutated. `computed` has no side effects.
- Every timer, event listener, observer and subscription is stopped on unmount, by the component
  or composable that started it.
- Imports are explicit; nothing is auto-imported.
- Layout that depends on the width uses `useBreakpoint`, or CSS at the same breakpoints. Do not
  add another `matchMedia` or resize listener for it.
- Do not add module-level mutable state. `useWebSocket.ts`, `useAccessPath.ts` and
  `useBreakpoint.ts` have it and are legacy; their specs load a fresh copy of the module.

## Function design

- Functions and components are layered top-down. A component's `<script setup>` and a
  composable's body read as a sequence of steps named by intent; detail (request building,
  response mapping, formatting, timing logic) lives in the functions and composables they call.
- One level of abstraction per function body.
- Templates stay declarative: no multi-step logic or chained conditions in template expressions.
- The steps of a flow and their order (send, then re-read; confirm, then send) are visible in the
  high-level function, not folded into one callee's name.
- Extracted functions do not swallow errors to make the caller look clean.
- No abstraction for its own sake: no pass-through wrappers, no extraction of a one-off
  expression that already reads clearly. The endpoint objects in `src/api` are not such wrappers.
- Applies to code added or changed within the prompt's Scope. When changing an existing function
  or component, shape only the changed part. A restructuring worth making is reported.

## Fail loudly

- A failed write or command is never swallowed. It is shown to the user or rethrown.
- Any other swallowed error (an empty `catch`, a `catch` that only logs, or one that returns a
  fallback value) carries a comment saying why ignoring the failure is safe. Without that reason,
  the error is shown or rethrown.
- Two idioms need no comment: `formRef.validate().catch(() => false)`, and catching an
  `ElMessageBox` dismissal.
- An uncertain outcome (a timeout, a connection lost during a write) is never shown as success.
- A refusal by Talos is shown with the reason Talos gave, as sent.
- Existing swallowed errors without a comment are legacy code: do not add more, and do not
  rewrite them outside the prompt's Scope.

## i18n

- Every user-visible string is a key present in both `src/i18n/locales/zh-TW.ts` (the default)
  and `en.ts`, with the same placeholders. `localeKeys.test.ts` checks this.
- Keys are literals or constants the spec can resolve. A key built from a template literal is
  listed in `DYNAMIC_KEYS` in that spec.
- Components use `useI18n()`. Stores, composables and other modules use `i18n.global.t`, called
  when the text is needed, so it follows a language switch.
- A new meaning gets a new key. Do not reuse or reword an existing key for a different feature.

## Naming

- Components are PascalCase and multi-word (`App.vue` excepted).
- Composables are `useX` and live in `src/composables/`.
- Stores are `export const useXStore = defineStore('x', () => …)` (setup style). Only stores live
  in `src/stores/`.
- Endpoint objects are `xxxApi`, one per resource, in a camelCase file named after it.
- Booleans start with `is` / `has` / `can` / `should`. Numbers whose unit is not in the type carry
  it in the name (`intervalMs`).
- One concept, one word: use the term the code already uses; do not introduce synonyms.
- Existing names that do not follow these rules (the snake_case store files, `useConfigStore` in
  `modbus_config.ts`, the options-style `stores/wifi.ts`) are not renamed outside the prompt's
  Scope.

## Comments and docs

- Comments that document an invariant are kept verbatim, also when the code moves. When behaviour
  changes around one, keep it unchanged and add a separate `EXCEPTION:` paragraph after it.
- Code, specs and this file describe current behaviour only: no ticket numbers, no future plans.
  Decisions, scans and tickets have their own files under `docs/`.

## Reports

- Each fact in a report is tagged CONFIRMED (with file:line), INFERRED or UNVERIFIED.
