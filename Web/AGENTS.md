You are an expert in TypeScript, Angular, and scalable web application development. You write functional, maintainable, performant, and accessible code following Angular and TypeScript best practices.

## TypeScript Best Practices

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid the `any` type; use `unknown` when type is uncertain

## Angular Best Practices

- Always use standalone components over NgModules
- Must NOT set `standalone: true` inside Angular decorators. It's the default in Angular v20+.
- Do NOT set `changeDetection: ChangeDetectionStrategy.OnPush` explicitly. `OnPush` is the default in Angular v22+.
- Use signals for state management
- Implement lazy loading for feature routes
- Do NOT use the `@HostBinding` and `@HostListener` decorators. Put host bindings inside the `host` object of the `@Component` or `@Directive` decorator instead
- Use `NgOptimizedImage` for all static images.
  - `NgOptimizedImage` does not work for inline base64 images.

## Accessibility Requirements

- It MUST pass all AXE checks.
- It MUST follow all WCAG AA minimums, including focus management, color contrast, and ARIA attributes.

## Components

- Keep components small and focused on a single responsibility
- Use `input()` and `output()` functions instead of decorators
- Use `model()` for two-way bound properties with `[(prop)]` syntax instead of pairing `input()` with `output()`
- Use `computed()` for derived state
- Use `linkedSignal()` for state derived from multiple reactive sources that must stay synchronized
- Prefer inline templates for small components
- Prefer Signal Forms (`@angular/forms/signals`) for new forms. They are stable in Angular v22+ and provide signal-based state, type-safe field access, and schema-based validation
- When not using Signal Forms, prefer Reactive forms instead of Template-driven ones
- Do NOT use `ngClass`, use `class` bindings instead
- Do NOT use `ngStyle`, use `style` bindings instead
- Do NOT import `CommonModule`, import only the directives and pipes the template uses, such as `AsyncPipe` or `DatePipe`
- When using external templates/styles, use paths relative to the component TS file.

## State Management

- Use signals for local component state
- Use `computed()` for derived state
- Keep state transformations pure and predictable
- Do NOT use `mutate` on signals, use `update` or `set` instead

## Templates

- Keep templates simple and avoid complex logic
- Use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Use the async pipe to handle observables
- Do not assume globals like (`new Date()`) are available.

## Services

- Design services around a single responsibility
- Prefer the `@Service` decorator over `@Injectable({providedIn: 'root'})` for new singleton services (Angular v22+)
- Use the `inject()` function instead of constructor injection

<!-- BEGIN repo-specific — hand-written, NOT generated. Re-apply this block verbatim after
     `npx ng generate ai-config --tool claude-code --tool open-ai-codex --force`, which overwrites
     everything above it in both Web/CLAUDE.md and Web/AGENTS.md. Keep the two files identical. -->

## This app (`Web/`)

Angular 22.3 on Node 26 / npm 11. Scaffolded **zoneless** — there is no `zone.js` dependency and no `polyfills` entry in `angular.json`. Change detection relies on signals; avoid patterns that assume zone-based auto-detection (`setTimeout`-driven view updates, `NgZone.run`). Styles are SCSS; routing lives in `src/app/app.routes.ts`, providers in `src/app/app.config.ts`.

Tests run on **Vitest** (jsdom), not Karma/Jasmine — invoked through `ng test`. `tsconfig.spec.json` turns strict mode off for the spec files only (the skeleton suites are ported verbatim from the original site's `node --test` suite); app code stays strict.

The app itself is a port of the [kung-fu](https://github.com/degravef/kung-fu) stickboy demo — see `README.md` for its structure. Five rules it depends on:

- **Pure core, Angular shell.** `src/app/core/` (skeleton data, three.js rig, poses, saved-position validation) imports nothing from Angular and is covered by the ported suites. Keep it that way: it is what the tests pin down.
- **Global styles.** `src/styles.scss` is the original stylesheet, selectors unchanged; the component hosts in between are `display: contents` so `#app > …` and `.panel > .fold-btn` still match. A new component between two styled elements needs the same rule.
- **Saved entries come from the API, not the browser.** `LibraryStore` loads the whole library once from `GET /api/library` and then holds it in memory, so everything the views read stays synchronous; a change is applied locally, `revision` is bumped, and the matching `POST`/`PUT`/`DELETE` goes out afterwards. If that request fails the store only flips `apiOk` — nothing is rolled back, and the panel warns that the entry is not stored. `LibraryApi` is the one place that knows the wire shapes, and both sides now spell their fields the same way, so it translates nothing. **The entries that ship with the app are rows too** — 22 positions, 8 poses and one move, seeded by the `SeedBuiltins` migration and arriving through the same `GET /api/library`. Nothing is hard-coded in `core/` any more: a table compiled into the SPA could never be searched by the pose generator's matching step, which is why they moved. They are told apart by their id (`isBuiltin`), the backend refuses every write to them but a position's `description`, and an export leaves them out. `core/builtins.fixture.ts` is a generated copy of the seed, and exists only so the geometry suites still have joint values to measure.
- **The joint limits come from the API too.** What every joint may do — the axis its `flex` / `abd` / `twist` turn about, which way is positive, how far each goes — is `Api/joints.json`, served by `GET /api/joints`. `JointsApi` fetches it in a `provideAppInitializer`, before anything builds a `Stickboy`, and `configureJoints()` rewrites each `JointDef.dof` in place, so `JOINT_DEFS` and `JOINT_BY_NAME` stay the module-level constants every view imports. `core/joints.default.json` is the same table bundled here, applied at import time: it is what the Node suites measure, and what keeps a figure on screen when the API is down. `joints.default.spec.ts` fails if the two files drift apart. A channel whose `min` and `max` are both 0 is not in `dof` at all — no slider, no unlock. See [`Api/docs/joint-limits.md`](../Api/docs/joint-limits.md).
- **The natural-description form asks the API, not a model.** `NaturalDescription` posts what the user typed to `POST /api/decompose` through `PoseApi`, and renders what comes back: the description split into per-body-part descriptions and the constraints that hold for the whole body. The model call happens behind the .NET API (`Api → Bll → Ai`), so the SPA has no key and no second host to reach. Two things it owns: `language` is `i18n.langCode()` — the bare `fr` / `en` / `nl` the API takes, not the SPA's own `fr-BE` — and a failure is shown from the problem document's `detail`, which the backend writes as one readable sentence. The part selector is the list a generated pose will eventually be saved to; the decomposition finds the parts on its own, so it is not sent.

`environment.apiBaseUrl` is the same-origin `/api`; `proxy.conf.json` (wired into `angular.json`'s serve options) forwards it to the API on `http://localhost:5210`, so `npm start` needs `dotnet run --project ../Api/Api.csproj` and `docker compose up -d db` alongside it.

Specs that touch `LibraryStore` must provide `provideHttpClient()` + `provideHttpClientTesting()` and answer the start-up `GET /api/library` — see `src/app/services/library-store.spec.ts`. Answer it with `seededWire()` when the component under test shows built-ins and with `emptyWire()` otherwise, and save test entries **after** the flush: the answer replaces the library wholesale.

`Web.csproj` (net10.0) sits in this same directory and sets `DefaultItemExcludes` to keep MSBuild out of `node_modules/`, `dist/` and `.angular/`. Preserve that exclusion when editing the csproj.

`.mcp.json` registers the Angular CLI MCP server (`npx -y @angular/cli mcp`).

Note: npm 11's allow-scripts gate left `esbuild`, `lmdb`, `@parcel/watcher`, and `msgpackr-extract` install scripts unapproved. Builds and tests pass anyway; if a native-binary error appears, run `npm approve-scripts --allow-scripts-pending`.

```bash
cd Web
npm start                      # ng serve
npm run build                  # ng build
npm test                       # vitest via ng test
npx ng test --no-watch --include "src/app/core/kinematics.spec.ts"   # single spec file
npx ng generate component foo
```

Backend rules (3-tier + Core, Identity, EF Core, FluentValidation) are in `Api/AGENTS.md` — they do not apply here.

<!-- END repo-specific -->
