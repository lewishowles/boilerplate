# {{ PROJECT_NAME }}

A Vue 3 app built on Vite (via `vite-plus`), Vue Router, Pinia, Pinia Colada, Tailwind, and the `@lewishowles/*` component/helper/testing/lint ecosystem.

## Requirements

- macOS
- Bun

## Getting started

```bash
bun install
bun run dev
```

A new project has no `bun.lock`. The first `bun install` writes one.

The icons in `public/` and the social preview image `public/meta-default.webp` are grey placeholders. Replace them with the project's own images before launch, keeping the same file names and sizes.

## API setup

Choose one API mode when creating a project with `boilersuit new`:

- `fetch` keeps the native fetch client and `VITE_API_BASE_URL`
- `xano` keeps one Xano API-group client and `VITE_API_BASE_URL`
- `xano-grouped` uses one Xano instance client with `VITE_API_BASE_URL` (the instance URL), `VITE_API_APP_GROUP`, `VITE_API_AUTH_GROUP`, and `VITE_API_CORE_GROUP`

Every mode uses `src/composables/api/index.js`, `use-auth-api/` and `use-core-api/` as its public API adapters. Xano projects also have `src/composables/api/xano/` for the shared request wrapper, sort translator and `get-xano-query-parameters.js`. Grouped Xano adds `src/composables/api/use-group-api/` for named group adapters.

In the boilerplate, fetch is the default. The two Xano choices live in `src/composables/api-choices/xano/` and `src/composables/api-choices/xano-grouped/`. Project creation moves only the selected choice into `src/composables/api/`. It can leave an empty `api-choices/` folder behind, which Git ignores. Single-group Xano keeps the standard sign-in and core adapters, which call the selected API; grouped Xano supplies its own sign-in and core adapters.

Copy the generated `.env.example` to `.env` and fill in the values for the selected mode. `.env` is ignored by Git. In grouped mode, application queries use `useApi()`, authentication queries use `useAuthApi()`, and push subscriptions use `useCoreApi()`. In fetch and single-group Xano modes, push subscriptions use the normal API.

When a required setting is missing or empty, `bun run dev` stops and lists its name. `bun run build` lists the same missing settings as a warning and finishes, and so do `bun run lint` and the pre-commit check, which load the same config. Values in any `.env` file Vite loads, or in the shell, count, and `VITE_MOCK_DATA=true` skips the check. The required settings come from single-line `KEY=value` declarations in the root `.env.example`. To make one optional, put a line containing exactly `# Optional` directly above its declaration.

Set `VITE_VAPID_PUBLIC_KEY` to the public VAPID key that browser push subscriptions use. Leave it empty to keep notifications switched off. The VAPID private key belongs on the server and must not be placed in a `VITE_` variable.

To make a key pair, run `npx web-push generate-vapid-keys`. It prints a public key and a private key. Put the public key in `VITE_VAPID_PUBLIC_KEY` locally and in the deployment's `VITE_VAPID_PUBLIC_KEY` variable, as the bare string with no quotes. Give both keys to the server that sends notifications. Each app needs the public key from the same pair its server signs with, or browsers refuse to subscribe.

In development builds only, set `VITE_MOCK_AUTH=true` to sign in as the sample user in `src/queries/auth/current-user/index.js` without calling the API.

Set `VITE_MOCK_DATA=true` to show five sample rows from `src/queries/<name>/mock.js` on generated list pages. Each sample row opens on its edit page. Create and update saves log "Sample mode is on, so nothing was saved." with the request details; generated pages send no API requests. With any other value, generated pages use the API and show request errors as normal.

Add another grouped API by defining one environment value and a named adapter:

```js
import useGroupApi from "@/composables/api/use-group-api";

const reportsGroupId = import.meta.env.VITE_XANO_REPORTS_GROUP;

export default function useReportsApi() {
	return useGroupApi(reportsGroupId);
}
```

To remove grouping, point authentication calls at `useApi()`, remove `useAuthApi()` and any named group adapters, then remove the grouped environment values.

## Common commands

```bash
bun run dev            # Start the dev server
bun run build           # Build for production
bun run preview         # Preview the production build

bun run test:unit:run   # Run unit tests once
bun run test:unit       # Run unit tests in watch mode
bun run test:component  # Run Playwright component tests
bun run test:e2e        # Run Playwright end-to-end tests

bun run lint            # Check formatting and linting
bun run lint:fix        # Format and lint, auto-fixing where possible
```

## Dependencies

`@lewishowles/components`, `@lewishowles/helpers`, `@lewishowles/testing`, and `@lewishowles/lint-config` use `^` ranges, so a project picks up patch and minor releases automatically. Toolchain packages (`vite`, `vite-plus`, `vitest`, Playwright, and related plugins) are pinned to exact versions instead, so upgrades are a deliberate choice rather than silent drift. Check `package.json` for current versions.

## Testing

Unit tests run on Vitest (via `vite-plus`) and use `@lewishowles/testing/vue` for component mounting (`createMount`, `createDeepMount`) and composable testing (`withAppContext`), and `@lewishowles/testing/vitest` for `localStorage` mocking and console suppression: see `test/unit/setup.js`. Component and end-to-end tests run on Playwright, sharing config presets from `@lewishowles/testing/playwright`.

The router's auth guard (`src/router/middleware/auth.js`) only checks for a truthy `authToken` in `localStorage`; it doesn't validate against a real backend. To browse protected routes locally before a real auth backend exists, run `localStorage.setItem("authToken", "dev")` in devtools and reload.

## Routing

Page URLs match regardless of letter case, so `/Login` opens the same page as `/login`.

The Vue Router plugin in `vite.config.js` sets `caseSensitive: true`. That setting only affects Vue Router's experimental resolver, which this app doesn't use. It matches the default planned for the next major Vue Router release, so upgrading won't change it.

## Domain generator

`boilersuit generate domain` creates a complete resource domain for one collection: Pinia Colada queries and tests, mock data, list/create/details pages, a starter form, and a focused form test. The server variant also includes a server-table composable and test.

The generated code calls the project's fetch API helper. To build pages for a Xano API, use the separate `domain-mapper` tool instead.

### Fields

- `NAME`: collection name, plural lowercase kebab-case. Drives the query, component, composable, and page folders.
- `SINGULAR_NAME`: item name, singular lowercase kebab-case. Drives detail queries, actions, routes, and the starter form.
- `ENDPOINT`: API endpoint without a leading slash, such as `users` or `account/profile`.
- `ID_NAME`: item ID parameter name, camelCase. Used by detail queries, generated routes, and the update action.
- `LABEL_FIELD`: row label field, default `name`. It names each row's View link for screen readers, falling back to the record ID when the field is empty.
- `ACCEPTS_SEARCH`: whether the server list endpoint accepts search. The default is `yes`; use `--field ACCEPTS_SEARCH=no` to hide the search box and leave search out of list requests.

### Variants

- `--variant client`: loads the collection at once for front-end search, sort, and pagination.
- `--variant server`: adds server-side sort, pagination, and table state, with search when the list endpoint accepts it. This is the default when `--variant` is omitted.

Choose a variant for each generation. Only the selected variant's files are generated.

### Commands

```bash
# Inspect the generator fields and variants
boilersuit generators describe domain

# Preview first (client variant)
boilersuit generate preview domain --variant client \
	--field NAME=users \
	--field SINGULAR_NAME=user \
	--field ENDPOINT=users \
	--field ID_NAME=userId

# Generate (server variant)
boilersuit generate domain --variant server \
	--field NAME=users \
	--field SINGULAR_NAME=user \
	--field ENDPOINT=users \
	--field ID_NAME=userId \
	--field LABEL_FIELD=name
```

Rerun generation with `--skip-existing` to protect files you have already edited. Without it, generation overwrites the destination.

A very long domain name can push some generated lines past the formatter's width, and lint then reports formatting failures in those files. Run `bun run lint:fix` once after generating to fix them.

### What it generates

Both variants generate the resource's query keys, list query and test, mock data, details query and test, create/update actions and test, response helpers and test, query barrel, list page, create page, details page, starter form, and form test. The server variant also generates the server-table composable and test and wires the list query to server-side table controls.

Each domain also has a `definition.js` that declares its API client, list endpoint, record routes, record ID field (`idName`), cache keys, record formatter, and form value mapper once. The list, details, and actions use that definition. The routes load one record with GET, create with POST, and update with PATCH. You can edit each route's method and path for the domain. Both mapping directions live in `helpers.js`: `format<Item>` shapes API records for the app, and `format<Item>ForApi` shapes submitted form values for the API. The definition's `prepare` points at `format<Item>ForApi`, which returns the submitted values unchanged until you add field mapping to it.

For a request the domain's routes don't cover, import the definition from the query barrel and pass an explicit path to its API client. For example, a generated `users` domain can call `usersDomain.api.get("reports/users")`. The definition's `endpoint` is the list path; record requests use the definition's routes. Every request in the domain shares that one API client, so changing its settings, such as its base URL, changes them all.

The generated list query uses `useListQuery` for its request, mock data, record formatting, and result state. If a collection needs different list behaviour, edit its generated `list.js` to use `useQueryWrapper` directly. Keep the domain definition for the API client, endpoint, cache keys, and formatter, and keep the generated function's public return names for its pages and components.

Server lists send `page`, `per_page` (10), and `search`. When a column is sorted, they also send `sort_by` with the column name and `sort_order` as `asc` or `desc`; both sort fields are left out when no column is sorted. Each row links to its record's edit page using the field named by `ID_NAME`.

Lists send the signed-in user's site, site group or organisation filter. They wait for the user to load, so lists do not load for signed-out visitors. With `VITE_MOCK_DATA=true`, lists skip that wait and can show sample data without a signed-in user.

The generated details query uses `useRecordQuery` to load and format a record through the definition's read route. In sample mode, it loads the row matching the requested ID without an API request. If a record only needs a different method or path, edit its read route in the definition. If it needs something a route cannot express, such as query parameters, edit its generated `details.js` to use `useQueryWrapper` directly. Keep the generated function's public return names for its pages and components.

Generated create and edit pages use `useRecordSave` (`src/composables/forms/use-record-save.js`) to show success and error messages beside the form's submit button. Repeated submits for the same record share one running save. After creation, the app opens the new record's edit page using the create response's `ID_NAME` field. On edit, `buildUpdatePayload` (`src/helpers/forms/build-update-payload.js`) sends required fields and changed fields, leaving out an empty password. The edit page's `updateFields` list starts with required `name`; add new form inputs to this list, mark those that must always be sent as required, and mark a password input with `fieldType: "password"`. The edit page shows loading, not-found, and load-error states, with a retry button for load errors.

The generated create action uses `useRecordMutation` to send prepared form values through the definition's create route and refresh its cached queries after the request settles. The generated `use<Item>Actions()` function exposes `create<Item>` to forms. `prepare` receives a shallow copy of the submitted values, so it can add, rename, or remove top-level fields without changing the form's values. Replace nested objects and arrays rather than editing them, because the form still shares those.

The generated update action uses `useRecordMutation` to send prepared values through the definition's update route. It reads the ID from the submitted field that `idName` names and leaves that field out of the request body. It passes a shallow copy of the remaining values to `prepare`, then refreshes the domain's cached lists and records after the request settles. `use<Item>Actions()` exposes `update<Item>` to forms. In sample mode, create and update log the request without storing it.

When one create or update action needs something different, such as refreshing another domain's cache as well, write that action directly with `useMutationWrapper` in the generated actions file. Reuse the domain definition's `api`, `routes`, `keys`, `idName`, and `prepare` as needed for the request and cache refresh. Call `prepare` on a copy of the submitted values when the action uses the same field mapping. The domain's other actions can keep using the shared versions.

## Linting

`.oxlintrc.json` extends `@lewishowles/lint-config`'s shared `vue.json` and `comments.json` layers. `vp lint` and `vp check` ignore that list and take their layers from the `lint` block in `vite.config.js`, so when you add or remove a layer, change both. Add project-specific rule overrides, ignore patterns, or overrides blocks directly in `.oxlintrc.json`; see the `@lewishowles/lint-config` README for the merge rules.
