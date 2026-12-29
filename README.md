# DPUse App

<!-- OPENING_START -->

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![CI](https://github.com/dpuse/dpuse-app/actions/workflows/ci.yml/badge.svg)](https://github.com/dpuse/dpuse-app/actions/workflows/ci.yml)
[![CodeQL](https://github.com/dpuse/dpuse-app/actions/workflows/codeql.yml/badge.svg)](https://github.com/dpuse/dpuse-app/security/code-scanning)
![Coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fdpuse%2Fdpuse-app%2Fmain%2Fcode-health-reports%2Fvitest%2Fbadge.json)

The DPUse browser application.

[Report a Vulnerability](https://github.com/dpuse/dpuse-app/security/advisories/new) · [Open an Issue](https://github.com/dpuse/dpuse-app/issues)

## About DPUse

DPUse (Data Positioning & Use) is a browser-based app that gathers your data and puts it in context. You can then explore it through ready-made presentations or follow recipes to build your own data apps.

Read more in [About DPUse](https://www.dpuse.app/guide/getting-started/what-is-dpuse).

<!-- OPENING_END -->

## Browser Support

| Browser       | Minimum | Set by                                 |
| :------------ | ------: | :------------------------------------- |
| Chrome / Edge |     136 | ES2025 (`RegExp.escape`)               |
| Safari / iOS  |      26 | Trusted Types, `field-sizing: content` |
| Firefox       |     148 | Trusted Types                          |

[Trusted Types](https://caniuse.com/trusted-types) is a hard requirement, not a progressive enhancement. The CSP in `public/_headers` sets `require-trusted-types-for 'script'`, and `src/main.ts` installs the `default` policy, which refuses every script URL. The engine starts its worker through its own `dpuse-engine` policy. `src/main.ts` checks for a supported browser before it starts the app, so a browser without the API gets a message naming the versions DPUse needs instead of the app. Chrome and Edge have had it since 83; Safari 26 and Firefox 148 are the releases that complete the picture.

[`field-sizing: content`](https://caniuse.com/mdn-css_properties_field-sizing) (`src/components/ui/text/TextArea.vue`) only degrades — the textarea stops growing with its content — and needs Chrome 123.

ES2025 is what sets the Chrome floor at 136, the first release with all of it ([`RegExp.escape`](https://caniuse.com/mdn-javascript_builtins_regexp_escape) arrived last). Safari 26 and Firefox 148 already have it. Every DPUse project type-checks against the ES2025 library, so code that compiles runs in every supported browser.

Everything else in use sits below these versions: container queries, `dvh`/`dvw` units, `<dialog>` with `showModal()`, `:has()`, `color-mix()` and `Intl.Segmenter` (Firefox 125, the highest of them). `browserslist` in `package.json` is the single source for the floor. Everything else derives from it: `build.target` in `vite.config.ts`, the `compat/compat` ESLint rule that fails the lint on a newer API, and — via `browserslist-useragent-regexp` — the user-agent check and the message `src/main.ts` shows a browser that is too old to boot. Change `browserslist` and all three follow on the next lint and build; only the table above has to be edited by hand.

_Keep the table above in step with `browserslist`; nothing else needs touching._

## Domain Security

Infrastructure hosted on Cloudflare. Primary domain `dpuse.app`. Subdomains: `api.dpuse.app`, `auth.dpuse.app`, `engine-eu.dpuse.app`, `my.dpuse.app`, `sample-data-eu.dpuse.app`, `www.dpuse.app`.

| Category                 | Trusted Source                                             | Scope                                                                            |
| :----------------------- | :--------------------------------------------------------- | :------------------------------------------------------------------------------- |
| Threat / Reputation      | https://transparencyreport.google.com/safe-browsing/search | Malware, phishing, unsafe site listings.                                         |
| TLS / SSL                | https://www.ssllabs.com/ssltest                            | Certificate validity, protocol support, ciphers.                                 |
| HTTP Security Headers    | https://securityheaders.com/                               | CSP, HSTS, cookie flags, browser headers.                                        |
|                          | https://csp-evaluator.withgoogle.com                       | CSP policy strength and bypass risks.                                            |
|                          | https://www.immuniweb.com/websec                           | CSP, headers, and outdated library detection. **TODO: Required business email.** |
|                          | https://developer.mozilla.org/                             | Reference for header and cookie semantics.                                       |
| DNS / DNSSEC             | https://dnsviz.net                                         | DNSSEC validation, DNS misconfiguration.                                         |
| Certificate Transparency | https://crt.sh                                             | Unauthorized or unexpected certificate issuance.                                 |

_Email security (SPF/DKIM/DMARC) is not tracked here, as no `dpuse.app` subdomain currently sends mail._ **TODO: Need to check auth.dpuse.app (Hanko) does not require this.**

<!-- USAGE_START -->

## Usage

You may view or clone this repository for your own purposes.

```bash
git clone https://github.com/dpuse/dpuse-app.git
cd dpuse-app
npm install
```

_Requires [Node.js](https://nodejs.org/) 26 or later, [npm](https://www.npmjs.com/) 12 or later, and [TypeScript](https://www.typescriptlang.org/) 6.0.3 or a later 6.0 release. Later versions, including TypeScript 7, are not supported yet._

This repository is managed using the common set of actions provided by [@dpuse/dpuse-development](https://github.com/dpuse/dpuse-development). See the `scripts` block in [package.json](https://github.com/dpuse/dpuse-app/blob/main/package.json) for details.

### Release Status

DPUse is a new product, and this project is a release candidate: complete and in use across DPUse, but not yet at its first stable release.

Every release is listed on the [Releases](https://github.com/dpuse/dpuse-app/releases) page.

<!-- USAGE_END -->

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) + [Vue (Official)](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).

## Recommended Browser Setup

- Chromium-based browsers (Chrome, Edge, Brave, etc.):
    - [Vue.js devtools](https://chromewebstore.google.com/detail/vuejs-devtools/nhdogjmejiglipccpnnnanhbledajbpd)
    - [Turn on Custom Object Formatter in Chrome DevTools](http://bit.ly/object-formatters)
- Firefox:
    - [Vue.js devtools](https://addons.mozilla.org/en-US/firefox/addon/vue-js-devtools/)
    - [Turn on Custom Object Formatter in Firefox DevTools](https://fxdx.dev/firefox-devtools-custom-object-formatters/)

## Type Support for `.vue` Imports in TS

TypeScript cannot handle type information for `.vue` imports by default, so we replace the `tsc` CLI with `vue-tsc` for type checking. In editors, we need [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) to make the TypeScript language service aware of `.vue` types.

## Customize configuration

See [Vite Configuration Reference](https://vite.dev/config/).

## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Type-Check, Compile and Minify for Production

```sh
npm run build
```

### Run Unit Tests with [Vitest](https://vitest.dev/)

```sh
npm run test:unit
```

### Run End-to-End Tests with [Playwright](https://playwright.dev)

```sh
# Install browsers for the first run
npx playwright install

# When testing on CI, must build the project first
npm run build

# Runs the end-to-end tests
npm run test:e2e
# Runs the tests only on Chromium
npm run test:e2e -- --project=chromium
# Runs the tests of a specific file
npm run test:e2e -- e2e/landingPage.spec.ts
# Runs the tests in debug mode
npm run test:e2e -- --debug
```

### Lint with [ESLint](https://eslint.org/)

```sh
npm run lint
```

### Issues

- Zoom rotation issue on iOS Safari. Zoom or double click, reset, then rotate device, reset values will be lost. Only way to correct is to close and restart the app.

<!-- DEPENDENCY_LICENSES_START -->

## Dependency Licenses

License data is updated each time `npm run document` is run, using [CycloneDX](https://github.com/CycloneDX/cyclonedx-node-npm). The following table lists every package whose code, styles or assets are included in this project's build, as recorded by the build itself. Modules loaded at run time are not included; each documents its own. These dependencies have been checked and confirmed to use Apache-2.0, ISC, MIT, or OFL-1.1, all of which allow commercial use. All are used as published. Where the build has to adjust a dependency so it can be bundled, the adjustment only affects how its files are located and loaded, never what the code does. Developers cloning this repository should independently verify development dependencies.

| Dependency                                                             | Version | License(s)              | Document                                                                                                                   |
| :--------------------------------------------------------------------- | :-----: | :---------------------- | :------------------------------------------------------------------------------------------------------------------------- |
| [@ag-ui/core](https://github.com/ag-ui-protocol/ag-ui)                 |  1.0.0  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@ag-ui/core@1.0.0-LICENSE.txt)                   |
| [@dpuse/dpuse-shared](https://github.com/dpuse/dpuse-shared)           | 1.0.303 | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@dpuse/dpuse-shared@1.0.303-LICENSE.txt)         |
| [@fontsource-variable/inter](https://github.com/fontsource/font-files) |  6.0.1  | OFL-1.1                 | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@fontsource-variable/inter@6.0.1-LICENSE.txt)    |
| [@formkit/drag-and-drop](https://github.com/formkit/drag-and-drop)     |  0.9.0  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@formkit/drag-and-drop@0.9.0-LICENSE.txt)        |
| [@lucide/vue](https://github.com/lucide-icons/lucide)                  | 1.96.0  | ISC                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@lucide/vue@1.96.0-LICENSE.txt)                  |
| [@tanstack/ai](https://github.com/TanStack/ai)                         | 1.16.0  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@tanstack/ai@1.16.0-LICENSE.txt)                 |
| [@tanstack/ai-client](https://github.com/TanStack/ai)                  |  1.6.0  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@tanstack/ai-client@1.6.0-LICENSE.txt)           |
| [@tanstack/query-core](https://github.com/TanStack/query)              | 5.109.0 | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@tanstack/query-core@5.109.0-LICENSE.txt)        |
| [@tanstack/store](https://github.com/TanStack/store)                   | 0.11.3  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@tanstack/store@0.11.3-LICENSE.txt)              |
| [@tanstack/table-core](https://github.com/TanStack/table)              |  9.3.8  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@tanstack/table-core@9.3.8-LICENSE.txt)          |
| [@tanstack/virtual-core](https://github.com/TanStack/virtual)          | 3.22.3  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@tanstack/virtual-core@3.22.3-LICENSE.txt)       |
| [@tanstack/vue-query](https://github.com/TanStack/query)               | 5.109.0 | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@tanstack/vue-query@5.109.0-LICENSE.txt)         |
| [@tanstack/vue-table](https://github.com/TanStack/table)               |  9.3.8  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@tanstack/vue-table@9.3.8-LICENSE.txt)           |
| [@tanstack/vue-virtual](https://github.com/TanStack/virtual)           | 3.14.5  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@tanstack/vue-virtual@3.14.5-LICENSE.txt)        |
| [@teamhanko/hanko-frontend-sdk](https://github.com/teamhanko/hanko)    |  3.2.1  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@teamhanko/hanko-frontend-sdk@3.2.1-LICENSE.txt) |
| [@vue/reactivity](https://github.com/vuejs/core)                       | 3.5.48  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@vue/reactivity@3.5.48-LICENSE.txt)              |
| [@vue/runtime-core](https://github.com/vuejs/core)                     | 3.5.48  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@vue/runtime-core@3.5.48-LICENSE.txt)            |
| [@vue/runtime-dom](https://github.com/vuejs/core)                      | 3.5.48  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@vue/runtime-dom@3.5.48-LICENSE.txt)             |
| [@vue/shared](https://github.com/vuejs/core)                           | 3.5.48  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@vue/shared@3.5.48-LICENSE.txt)                  |
| [@vueuse/core](https://github.com/vueuse/vueuse)                       | 14.4.0  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@vueuse/core@14.4.0-LICENSE.txt)                 |
| [@vueuse/core](https://github.com/vueuse/vueuse)                       | 15.1.0  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@vueuse/core@15.1.0-LICENSE.txt)                 |
| [@vueuse/shared](https://github.com/vueuse/vueuse)                     | 14.4.0  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@vueuse/shared@14.4.0-LICENSE.txt)               |
| [@vueuse/shared](https://github.com/vueuse/vueuse)                     | 15.1.0  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/@vueuse/shared@15.1.0-LICENSE.txt)               |
| [dompurify](https://github.com/cure53/DOMPurify)                       |  3.5.2  | (MPL-2.0 OR Apache-2.0) | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/dompurify@3.5.2-LICENSE.txt)                     |
| [fast-json-patch](https://github.com/Starcounter-Jack/JSON-Patch)      |  3.1.1  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/fast-json-patch@3.1.1-LICENSE.txt)               |
| [flag-icons](https://github.com/lipis/flag-icons)                      | 7.10.0  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/flag-icons@7.10.0-LICENSE.txt)                   |
| [minisearch](https://github.com/lucaong/minisearch)                    |  7.3.0  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/minisearch@7.3.0-LICENSE.txt)                    |
| [ohash](https://github.com/unjs/ohash)                                 | 2.0.12  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/ohash@2.0.12-LICENSE.txt)                        |
| [partial-json](https://github.com/promplate/partial-json-parser-js)    |  0.1.7  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/partial-json@0.1.7-LICENSE.txt)                  |
| [reka-ui](https://github.com/unovue/reka-ui)                           | 2.13.1  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/reka-ui@2.13.1-LICENSE.txt)                      |
| [squire-rte](https://github.com/neilj/Squire)                          | 2.4.11  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/squire-rte@2.4.11-LICENSE.txt)                   |
| [tailwindcss](https://github.com/tailwindlabs/tailwindcss)             |  4.3.5  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/tailwindcss@4.3.5-LICENSE.txt)                   |
| [tinybase](https://github.com/tinyplex/tinybase)                       | 10.1.0  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/tinybase@10.1.0-LICENSE.txt)                     |
| [valibot](https://github.com/open-circle/valibot)                      |  1.6.0  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/valibot@1.6.0-LICENSE.txt)                       |
| [vue-router](https://github.com/vuejs/router)                          |  5.7.7  | MIT                     | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/vue-router@5.7.7-LICENSE.txt)                    |
| [web-vitals](https://github.com/GoogleChrome/web-vitals)               |  6.2.3  | Apache-2.0              | [LICENSE](https://github.com/dpuse/dpuse-app/blob/main/licenses/downloads/web-vitals@6.2.3-LICENSE.txt)                    |

### Dependency Tree

The dependency tree below shows how each package in the table above is reached — direct and transitive — along with its installed version, release date, and update status. A package that does not ship itself, such as one whose parts are bundled separately, is left out and what ships beneath it is shown in its place. Packages flagged ❗ have a newer version available; ⚠️ indicates a package that hasn't been updated in the last 6 months or longer. Neither flag necessarily indicates a problem: we let new releases stabilise before upgrading, and some packages are mature and stable (have limited or no dependencies), so they require no active development.

- **[@dpuse/dpuse-shared](https://github.com/dpuse/dpuse-shared)** 1.0.303 — this month: 2026-12-28
    - **[valibot](https://github.com/open-circle/valibot)** 1.6.0 — this month: 2026-12-04
- **[@fontsource-variable/inter](https://github.com/fontsource/font-files)** 6.0.1 — this month: 2026-12-27
- **[@formkit/drag-and-drop](https://github.com/formkit/drag-and-drop)** 0.9.0 — 1 mth ago: 2026-11-24
- **[@lucide/vue](https://github.com/lucide-icons/lucide)** 1.96.0 — this month: 2026-12-23
- **[@tanstack/ai-client](https://github.com/TanStack/ai)** 1.6.0 — this month: 2026-12-16
    - **[@tanstack/ai](https://github.com/TanStack/ai)** 1.16.0 — this month: 2026-12-23
    - **[@tanstack/store](https://github.com/TanStack/store)** 0.11.3 — 1 mth ago: 2026-11-22
- **[@tanstack/ai](https://github.com/TanStack/ai)** 1.16.0 — this month: 2026-12-23
    - **[@ag-ui/core](https://github.com/ag-ui-protocol/ag-ui)** 1.0.0 — 3 mths ago: 2026-09-17 → latest: 1.0.9 — this month: 2026-12-28 ❗
    - **[fast-json-patch](https://github.com/Starcounter-Jack/JSON-Patch)** 3.1.1 — 57 mths ago: 2022-03-24 ⚠️ → latest: 3.2.1 — this month: 2026-12-26 ❗
    - **[partial-json](https://github.com/promplate/partial-json-parser-js)** 0.1.7 — 31 mths ago: 2024-05-14 ⚠️
- **[@tanstack/vue-query](https://github.com/TanStack/query)** 5.109.0 — this month: 2026-12-27
    - **[@tanstack/query-core](https://github.com/TanStack/query)** 5.109.0 — this month: 2026-12-27
- **[@tanstack/vue-table](https://github.com/TanStack/table)** 9.3.8 — this month: 2026-12-25
    - **[@tanstack/store](https://github.com/TanStack/store)** 0.11.3 — 1 mth ago: 2026-11-22
    - **[@tanstack/table-core](https://github.com/TanStack/table)** 9.3.8 — this month: 2026-12-25
        - **[@tanstack/store](https://github.com/TanStack/store)** 0.11.3 — 1 mth ago: 2026-11-22
- **[@tanstack/vue-virtual](https://github.com/TanStack/virtual)** 3.14.5 — this month: 2026-12-28
    - **[@tanstack/virtual-core](https://github.com/TanStack/virtual)** 3.22.3 — this month: 2026-12-28
- **[@teamhanko/hanko-frontend-sdk](https://github.com/teamhanko/hanko)** 3.2.1 — this month: 2026-12-11
- **[@vueuse/core](https://github.com/vueuse/vueuse)** 15.1.0 — 1 mth ago: 2026-11-23
    - **[@vueuse/shared](https://github.com/vueuse/vueuse)** 15.1.0 — 1 mth ago: 2026-11-23
- **[dompurify](https://github.com/cure53/DOMPurify)** 3.5.2 — this month: 2026-12-20
- **[flag-icons](https://github.com/lipis/flag-icons)** 7.10.0 — this month: 2026-12-25
- **[minisearch](https://github.com/lucaong/minisearch)** 7.3.0 — this month: 2026-12-22
- **[reka-ui](https://github.com/unovue/reka-ui)** 2.13.1 — this month: 2026-12-26
    - **[@tanstack/vue-virtual](https://github.com/TanStack/virtual)** 3.14.5 — this month: 2026-12-28
    - **[@vueuse/core](https://github.com/vueuse/vueuse)** 14.4.0 — 5 mths ago: 2026-07-29 → latest: 15.1.0 — 1 mth ago: 2026-11-23 ❗
        - **[@vueuse/shared](https://github.com/vueuse/vueuse)** 14.4.0 — 5 mths ago: 2026-07-29 → latest: 15.1.0 — 1 mth ago: 2026-11-23 ❗
    - **[@vueuse/shared](https://github.com/vueuse/vueuse)** 14.4.0 — 5 mths ago: 2026-07-29 → latest: 15.1.0 — 1 mth ago: 2026-11-23 ❗
    - **[ohash](https://github.com/unjs/ohash)** 2.0.12 — 4 mths ago: 2026-08-14
- **[squire-rte](https://github.com/neilj/Squire)** 2.4.11 — 1 mth ago: 2026-11-10
- **[tinybase](https://github.com/tinyplex/tinybase)** 10.1.0 — 1 mth ago: 2026-11-12
    - **[valibot](https://github.com/open-circle/valibot)** 1.6.0 — this month: 2026-12-04
- **[vue-router](https://github.com/vuejs/router)** 5.7.7 — this month: 2026-12-24
    - **[@vue/shared](https://github.com/vuejs/core)** 3.5.48 — this month: 2026-12-18
- **[@vue/runtime-dom](https://github.com/vuejs/core)** 3.5.48 — this month: 2026-12-18
    - **[@vue/reactivity](https://github.com/vuejs/core)** 3.5.48 — this month: 2026-12-18
        - **[@vue/shared](https://github.com/vuejs/core)** 3.5.48 — this month: 2026-12-18
    - **[@vue/runtime-core](https://github.com/vuejs/core)** 3.5.48 — this month: 2026-12-18
        - **[@vue/reactivity](https://github.com/vuejs/core)** 3.5.48 — this month: 2026-12-18
        - **[@vue/shared](https://github.com/vuejs/core)** 3.5.48 — this month: 2026-12-18
    - **[@vue/shared](https://github.com/vuejs/core)** 3.5.48 — this month: 2026-12-18
- **[web-vitals](https://github.com/GoogleChrome/web-vitals)** 6.2.3 — 2 mths ago: 2026-10-05
- **[tailwindcss](https://github.com/tailwindlabs/tailwindcss)** 4.3.5 — 1 mth ago: 2026-11-06

<!-- DEPENDENCY_LICENSES_END -->

<!-- BUNDLE_START -->

## Bundle Analysis

This report is updated with each release, from the bundle the release builds, using [Sonda](https://sonda.dev/), which analyses final source maps to reveal the actual effects of tree-shaking and minification rather than relying on pre-build estimates.

_Note: Sonda's Vite reports currently exclude CSS files, since Vite does not generate source maps for CSS._

| Chunk/Module/File                                                                                                                                                            | Composition                                                                                     |
| :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------- |
| **All 152 files**                                                                                                                                                            | 2.4&nbsp;MB&nbsp;·&nbsp;gzip&nbsp;1.1&nbsp;MB                                                   |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/index-Bi514f4g.js">…workers/default/assets/assets/index-Bi514f4g.js</abbr>**                              | 339.7&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;117.8&nbsp;kB&nbsp;·&nbsp;13.7%&nbsp;of&nbsp;the&nbsp;build |
| &nbsp;&nbsp;&nbsp;&nbsp;src → index.ts + 55 more                                                                                                                             | `████░░░░░░░░░░░░░░░░`&nbsp;17.8%&nbsp;·&nbsp;60.5&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;@vue/runtime-core → <abbr title="dist/runtime-core.esm-bundler.js">…runtime-core.esm-bundler.js</abbr>                                               | `███░░░░░░░░░░░░░░░░░`&nbsp;14.7%&nbsp;·&nbsp;49.8&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;@dpuse/dpuse-shared → dist/dpuse-shared.es.js                                                                                                        | `██░░░░░░░░░░░░░░░░░░`&nbsp;10.1%&nbsp;·&nbsp;34.3&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;dompurify → dist/purify.es.mjs                                                                                                                       | `██░░░░░░░░░░░░░░░░░░`&nbsp;9.3%&nbsp;·&nbsp;31.5&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;@tanstack/query-core → build/modern/query.js + 14 more                                                                                               | `█░░░░░░░░░░░░░░░░░░░`&nbsp;7.2%&nbsp;·&nbsp;24.6&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;vue-router → dist/vue-router.js + 6 more                                                                                                             | `█░░░░░░░░░░░░░░░░░░░`&nbsp;6.9%&nbsp;·&nbsp;23.4&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;@vueuse/core → dist/index.js                                                                                                                         | `█░░░░░░░░░░░░░░░░░░░`&nbsp;6.6%&nbsp;·&nbsp;22.4&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;@vue/reactivity → dist/reactivity.esm-bundler.js                                                                                                     | `█░░░░░░░░░░░░░░░░░░░`&nbsp;5.2%&nbsp;·&nbsp;17.5&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;@vue/runtime-dom → <abbr title="dist/runtime-dom.esm-bundler.js">…t/runtime-dom.esm-bundler.js</abbr>                                                | `█░░░░░░░░░░░░░░░░░░░`&nbsp;4.9%&nbsp;·&nbsp;16.6&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;@vueuse/shared → dist/index.js                                                                                                                       | `░░░░░░░░░░░░░░░░░░░░`&nbsp;1.5%&nbsp;·&nbsp;5.1&nbsp;kB                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → <abbr title="dist/esm/shared/src/build/buildLucideIconNode.mjs">…src/build/buildLucideIconNode.mjs</abbr> + 20 more                    | `░░░░░░░░░░░░░░░░░░░░`&nbsp;1.4%&nbsp;·&nbsp;4.9&nbsp;kB                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;@vue/shared → dist/shared.esm-bundler.js                                                                                                             | `░░░░░░░░░░░░░░░░░░░░`&nbsp;1.2%&nbsp;·&nbsp;4.1&nbsp;kB                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;@tanstack/vue-query → <abbr title="build/modern/queryClient.js">…ild/modern/queryClient.js</abbr> + 4 more                                           | `░░░░░░░░░░░░░░░░░░░░`&nbsp;0.9%&nbsp;·&nbsp;3.1&nbsp;kB                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██░░░░░░░░░░░░░░░░░░`&nbsp;12.3%&nbsp;·&nbsp;41.9&nbsp;kB                                      |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ChatPanel-ALUItqPZ.js">…ers/default/assets/assets/ChatPanel-ALUItqPZ.js</abbr>**                          | 235.2&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;63.9&nbsp;kB&nbsp;·&nbsp;9.5%&nbsp;of&nbsp;the&nbsp;build   |
| &nbsp;&nbsp;&nbsp;&nbsp;@tanstack/ai-client → dist/esm/chat-client.js + 13 more                                                                                              | `█████████░░░░░░░░░░░`&nbsp;44.8%&nbsp;·&nbsp;105.4&nbsp;kB                                     |
| &nbsp;&nbsp;&nbsp;&nbsp;@tanstack/ai → <abbr title="dist/esm/activities/chat/stream/processor.js">…ivities/chat/stream/processor.js</abbr> + 29 more                         | `████████░░░░░░░░░░░░`&nbsp;38.5%&nbsp;·&nbsp;90.5&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → tanstackClientTools.ts + 16 more                                                                                                               | `█░░░░░░░░░░░░░░░░░░░`&nbsp;6.5%&nbsp;·&nbsp;15.3&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;fast-json-patch → module/core.mjs + 3 more                                                                                                           | `█░░░░░░░░░░░░░░░░░░░`&nbsp;4.2%&nbsp;·&nbsp;9.8&nbsp;kB                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;partial-json → dist/index.js + 1 more                                                                                                                | `░░░░░░░░░░░░░░░░░░░░`&nbsp;1.5%&nbsp;·&nbsp;3.6&nbsp;kB                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;@tanstack/store → dist/alien.js + 1 more                                                                                                             | `░░░░░░░░░░░░░░░░░░░░`&nbsp;1.5%&nbsp;·&nbsp;3.5&nbsp;kB                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;@ag-ui/core → dist/version-CTNE2I0_.mjs                                                                                                              | `░░░░░░░░░░░░░░░░░░░░`&nbsp;0.5%&nbsp;·&nbsp;1.1&nbsp;kB                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → <abbr title="dist/esm/icons/gallery-vertical-end.mjs">…sm/icons/gallery-vertical-end.mjs</abbr> + 1 more                               | `░░░░░░░░░░░░░░░░░░░░`&nbsp;0.1%&nbsp;·&nbsp;296&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `░░░░░░░░░░░░░░░░░░░░`&nbsp;2.4%&nbsp;·&nbsp;5.6&nbsp;kB                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/SelectItemPanel-hdw3g2cn.js">…fault/assets/assets/SelectItemPanel-hdw3g2cn.js</abbr>**                    | 180.9&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;52.3&nbsp;kB&nbsp;·&nbsp;7.3%&nbsp;of&nbsp;the&nbsp;build   |
| &nbsp;&nbsp;&nbsp;&nbsp;src → SelectItemPanel.vue + 15 more                                                                                                                  | `████████████░░░░░░░░`&nbsp;60.3%&nbsp;·&nbsp;109.0&nbsp;kB                                     |
| &nbsp;&nbsp;&nbsp;&nbsp;reka-ui → dist/Listbox/ListboxRoot.js + 21 more                                                                                                      | `███░░░░░░░░░░░░░░░░░`&nbsp;13.5%&nbsp;·&nbsp;24.4&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → <abbr title="dist/esm/icons/arrows-to-axis-dashed-vertical.mjs">…rrows-to-axis-dashed-vertical.mjs</abbr> + 13 more                    | `░░░░░░░░░░░░░░░░░░░░`&nbsp;1.8%&nbsp;·&nbsp;3.2&nbsp;kB                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████░░░░░░░░░░░░░░░`&nbsp;24.4%&nbsp;·&nbsp;44.2&nbsp;kB                                      |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/inter-extra-opsz-normal-D_Qye100.woff2">…s/assets/inter-extra-opsz-normal-D_Qye100.woff2</abbr>**         | 157.6&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;157.7&nbsp;kB&nbsp;·&nbsp;6.3%&nbsp;of&nbsp;the&nbsp;build  |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/index-C4MKPJWD.css">…orkers/default/assets/assets/index-C4MKPJWD.css</abbr>**                             | 152.8&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;28.0&nbsp;kB&nbsp;·&nbsp;6.2%&nbsp;of&nbsp;the&nbsp;build   |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/inter-latin-ext-opsz-normal-YkemFVS8.woff2">…sets/inter-latin-ext-opsz-normal-YkemFVS8.woff2</abbr>**     | 127.1&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;127.1&nbsp;kB&nbsp;·&nbsp;5.1%&nbsp;of&nbsp;the&nbsp;build  |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/Table-CZN9lVOL.js">…workers/default/assets/assets/Table-CZN9lVOL.js</abbr>**                              | 113.7&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;31.7&nbsp;kB&nbsp;·&nbsp;4.6%&nbsp;of&nbsp;the&nbsp;build   |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ColumnDetail.vue + 19 more                                                                                                                     | `████████░░░░░░░░░░░░`&nbsp;40.8%&nbsp;·&nbsp;46.4&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;@tanstack/table-core → <abbr title="dist/features/column-pinning/columnPinningFeature.utils.js">…nPinningFeature.utils.js</abbr> + 32 more           | `██████░░░░░░░░░░░░░░`&nbsp;31.9%&nbsp;·&nbsp;36.3&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;@tanstack/vue-table → dist/merge-proxy.js + 2 more                                                                                                   | `░░░░░░░░░░░░░░░░░░░░`&nbsp;1.9%&nbsp;·&nbsp;2.1&nbsp;kB                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/columns-3-cog.mjs + 3 more                                                                                              | `░░░░░░░░░░░░░░░░░░░░`&nbsp;1.3%&nbsp;·&nbsp;1.5&nbsp;kB                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;@tanstack/store → dist/shallow.js                                                                                                                    | `░░░░░░░░░░░░░░░░░░░░`&nbsp;0.6%&nbsp;·&nbsp;676&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████░░░░░░░░░░░░░░░`&nbsp;23.5%&nbsp;·&nbsp;26.7&nbsp;kB                                      |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/SessionDataPanel-w_825fiH.js">…ault/assets/assets/SessionDataPanel-w_825fiH.js</abbr>**                   | 107.8&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;33.4&nbsp;kB&nbsp;·&nbsp;4.3%&nbsp;of&nbsp;the&nbsp;build   |
| &nbsp;&nbsp;&nbsp;&nbsp;src → SessionDataPanel.vue + 16 more                                                                                                                 | `█████████░░░░░░░░░░░`&nbsp;44.7%&nbsp;·&nbsp;48.2&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;reka-ui → dist/Splitter/SplitterGroup.js + 24 more                                                                                                   | `█████░░░░░░░░░░░░░░░`&nbsp;25.5%&nbsp;·&nbsp;27.5&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → <abbr title="dist/esm/icons/chart-no-axes-column.mjs">…sm/icons/chart-no-axes-column.mjs</abbr>                                        | `░░░░░░░░░░░░░░░░░░░░`&nbsp;0.2%&nbsp;·&nbsp;190&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;29.7%&nbsp;·&nbsp;32.0&nbsp;kB                                      |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ExploreDataPanel-DDOCchSe.js">…ault/assets/assets/ExploreDataPanel-DDOCchSe.js</abbr>**                   | 89.2&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;25.4&nbsp;kB&nbsp;·&nbsp;3.6%&nbsp;of&nbsp;the&nbsp;build    |
| &nbsp;&nbsp;&nbsp;&nbsp;src → InvestigateDataPanel.vue + 4 more                                                                                                              | `█████████░░░░░░░░░░░`&nbsp;43.1%&nbsp;·&nbsp;38.4&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;@formkit/drag-and-drop → index.mjs + 1 more                                                                                                          | `███████░░░░░░░░░░░░░`&nbsp;36.0%&nbsp;·&nbsp;32.1&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/database-search.mjs + 2 more                                                                                            | `░░░░░░░░░░░░░░░░░░░░`&nbsp;0.8%&nbsp;·&nbsp;766&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████░░░░░░░░░░░░░░░░`&nbsp;20.1%&nbsp;·&nbsp;17.9&nbsp;kB                                      |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/es-Bx5x5zRk.svg">…1/workers/default/assets/assets/es-Bx5x5zRk.svg</abbr>**                                | 78.8&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;14.8&nbsp;kB&nbsp;·&nbsp;3.2%&nbsp;of&nbsp;the&nbsp;build    |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/inter-latin-opsz-normal-BIGLAmUE.woff2">…s/assets/inter-latin-opsz-normal-BIGLAmUE.woff2</abbr>**         | 72.9&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;72.9&nbsp;kB&nbsp;·&nbsp;2.9%&nbsp;of&nbsp;the&nbsp;build    |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/StudioDescriptorsPanel-DHkpB0jh.js">…ssets/assets/StudioDescriptorsPanel-DHkpB0jh.js</abbr>**             | 64.3&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;20.0&nbsp;kB&nbsp;·&nbsp;2.6%&nbsp;of&nbsp;the&nbsp;build    |
| &nbsp;&nbsp;&nbsp;&nbsp;squire-rte → dist/squire.mjs                                                                                                                         | `██████████████████░░`&nbsp;90.6%&nbsp;·&nbsp;58.3&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → TextEditor.vue + 1 more                                                                                                                        | `█░░░░░░░░░░░░░░░░░░░`&nbsp;5.6%&nbsp;·&nbsp;3.6&nbsp;kB                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/italic.mjs + 2 more                                                                                                     | `░░░░░░░░░░░░░░░░░░░░`&nbsp;0.8%&nbsp;·&nbsp;505&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█░░░░░░░░░░░░░░░░░░░`&nbsp;3.1%&nbsp;·&nbsp;2.0&nbsp;kB                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/DataViewDocument-D-xzTCSd.js">…ault/assets/assets/DataViewDocument-D-xzTCSd.js</abbr>**                   | 55.9&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;16.7&nbsp;kB&nbsp;·&nbsp;2.3%&nbsp;of&nbsp;the&nbsp;build    |
| &nbsp;&nbsp;&nbsp;&nbsp;src → DataViewDocument.vue + 10 more                                                                                                                 | `██████████░░░░░░░░░░`&nbsp;49.9%&nbsp;·&nbsp;27.9&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → <abbr title="dist/esm/icons/fingerprint-pattern.mjs">…esm/icons/fingerprint-pattern.mjs</abbr> + 30 more                               | `███░░░░░░░░░░░░░░░░░`&nbsp;14.1%&nbsp;·&nbsp;7.9&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███████░░░░░░░░░░░░░`&nbsp;35.9%&nbsp;·&nbsp;20.1&nbsp;kB                                      |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/esm-uHVr9mMI.js">…1/workers/default/assets/assets/esm-uHVr9mMI.js</abbr>**                                | 43.8&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;12.2&nbsp;kB&nbsp;·&nbsp;1.8%&nbsp;of&nbsp;the&nbsp;build    |
| &nbsp;&nbsp;&nbsp;&nbsp;@tanstack/virtual-core → dist/esm/index.js + 4 more                                                                                                  | `████████████████████`&nbsp;99.0%&nbsp;·&nbsp;43.3&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;@tanstack/vue-virtual → dist/esm/index.js                                                                                                            | `░░░░░░░░░░░░░░░░░░░░`&nbsp;0.8%&nbsp;·&nbsp;373&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `░░░░░░░░░░░░░░░░░░░░`&nbsp;0.2%&nbsp;·&nbsp;96&nbsp;B                                          |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/inter-cyrillic-ext-opsz-normal-Bwumsc8_.woff2">…s/inter-cyrillic-ext-opsz-normal-Bwumsc8\_.woff2</abbr>** | 39.6&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;39.6&nbsp;kB&nbsp;·&nbsp;1.6%&nbsp;of&nbsp;the&nbsp;build    |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/workspaceStore-DcyFId6Z.js">…efault/assets/assets/workspaceStore-DcyFId6Z.js</abbr>**                     | 33.2&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;13.7&nbsp;kB&nbsp;·&nbsp;1.3%&nbsp;of&nbsp;the&nbsp;build    |
| &nbsp;&nbsp;&nbsp;&nbsp;tinybase → index.js + 1 more                                                                                                                         | `██████████████████░░`&nbsp;92.2%&nbsp;·&nbsp;30.6&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → workspaceStore.ts                                                                                                                              | `█░░░░░░░░░░░░░░░░░░░`&nbsp;7.3%&nbsp;·&nbsp;2.4&nbsp;kB                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `░░░░░░░░░░░░░░░░░░░░`&nbsp;0.6%&nbsp;·&nbsp;192&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/contextModels-BAiN1W7Y.js">…default/assets/assets/contextModels-BAiN1W7Y.js</abbr>**                      | 31.5&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;6.4&nbsp;kB&nbsp;·&nbsp;1.3%&nbsp;of&nbsp;the&nbsp;build     |
| &nbsp;&nbsp;&nbsp;&nbsp;src → contextModels.ts                                                                                                                               | `░░░░░░░░░░░░░░░░░░░░`&nbsp;1.1%&nbsp;·&nbsp;345&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████████████████████`&nbsp;98.9%&nbsp;·&nbsp;31.2&nbsp;kB                                      |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/inter-greek-opsz-normal-DmIEPsSR.woff2">…s/assets/inter-greek-opsz-normal-DmIEPsSR.woff2</abbr>**         | 28.7&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;28.7&nbsp;kB&nbsp;·&nbsp;1.2%&nbsp;of&nbsp;the&nbsp;build    |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/inter-cyrillic-opsz-normal-D2VyQGsV.woff2">…ssets/inter-cyrillic-opsz-normal-D2VyQGsV.woff2</abbr>**      | 28.2&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;28.2&nbsp;kB&nbsp;·&nbsp;1.1%&nbsp;of&nbsp;the&nbsp;build    |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/sdk.modern-CnF0iw1Z.js">…rs/default/assets/assets/sdk.modern-CnF0iw1Z.js</abbr>**                         | 27.8&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;8.1&nbsp;kB&nbsp;·&nbsp;1.1%&nbsp;of&nbsp;the&nbsp;build     |
| &nbsp;&nbsp;&nbsp;&nbsp;@teamhanko/hanko-frontend-sdk → <abbr title="dist/sdk.modern.js">…t/sdk.modern.js</abbr>                                                             | `███████████████████░`&nbsp;97.0%&nbsp;·&nbsp;26.9&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█░░░░░░░░░░░░░░░░░░░`&nbsp;3.0%&nbsp;·&nbsp;859&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/LibraryDocumentPanel-HK1yRKv5.js">…/assets/assets/LibraryDocumentPanel-HK1yRKv5.js</abbr>**               | 23.5&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;8.3&nbsp;kB&nbsp;·&nbsp;0.9%&nbsp;of&nbsp;the&nbsp;build     |
| &nbsp;&nbsp;&nbsp;&nbsp;minisearch → dist/es/index.js                                                                                                                        | `███████████████░░░░░`&nbsp;75.9%&nbsp;·&nbsp;17.8&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → LibraryDocumentPanel.vue + 2 more                                                                                                              | `████░░░░░░░░░░░░░░░░`&nbsp;20.3%&nbsp;·&nbsp;4.8&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█░░░░░░░░░░░░░░░░░░░`&nbsp;3.7%&nbsp;·&nbsp;894&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/SessionPluginsPanel-Cyymd66g.js">…t/assets/assets/SessionPluginsPanel-Cyymd66g.js</abbr>**                | 20.6&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;6.7&nbsp;kB&nbsp;·&nbsp;0.8%&nbsp;of&nbsp;the&nbsp;build     |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ContextModelPanel.vue + 12 more                                                                                                                | `████████████░░░░░░░░`&nbsp;61.2%&nbsp;·&nbsp;12.6&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████████░░░░░░░░░░░░`&nbsp;38.8%&nbsp;·&nbsp;8.0&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/EventQueriesOverview-DU9kKZ6x.js">…/assets/assets/EventQueriesOverview-DU9kKZ6x.js</abbr>**               | 18.7&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;5.8&nbsp;kB&nbsp;·&nbsp;0.8%&nbsp;of&nbsp;the&nbsp;build     |
| &nbsp;&nbsp;&nbsp;&nbsp;src → EventQueriesOverview.vue + 2 more                                                                                                              | `████████████░░░░░░░░`&nbsp;61.5%&nbsp;·&nbsp;11.5&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████████░░░░░░░░░░░░`&nbsp;38.5%&nbsp;·&nbsp;7.2&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/personPlaceholder.png">…v1/workers/default/assets/personPlaceholder.png</abbr>**                                 | 16.9&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;16.5&nbsp;kB&nbsp;·&nbsp;0.7%&nbsp;of&nbsp;the&nbsp;build    |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/dataFormatIcons-Ci0oAzRi.js">…fault/assets/assets/dataFormatIcons-Ci0oAzRi.js</abbr>**                    | 16.7&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;5.0&nbsp;kB&nbsp;·&nbsp;0.7%&nbsp;of&nbsp;the&nbsp;build     |
| &nbsp;&nbsp;&nbsp;&nbsp;src → dataFormatIcons.ts                                                                                                                             | `████████████████████`&nbsp;99.9%&nbsp;·&nbsp;16.7&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `░░░░░░░░░░░░░░░░░░░░`&nbsp;0.1%&nbsp;·&nbsp;15&nbsp;B                                          |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/performanceTracking-aW-jHq9G.js">…t/assets/assets/performanceTracking-aW-jHq9G.js</abbr>**                | 16.5&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;5.6&nbsp;kB&nbsp;·&nbsp;0.7%&nbsp;of&nbsp;the&nbsp;build     |
| &nbsp;&nbsp;&nbsp;&nbsp;web-vitals → dist/web-vitals.attribution.js                                                                                                          | `██████████████████░░`&nbsp;89.7%&nbsp;·&nbsp;14.8&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → performanceTracking.ts                                                                                                                         | `██░░░░░░░░░░░░░░░░░░`&nbsp;9.9%&nbsp;·&nbsp;1.6&nbsp;kB                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `░░░░░░░░░░░░░░░░░░░░`&nbsp;0.4%&nbsp;·&nbsp;65&nbsp;B                                          |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/dataViewStore-Cjq-gz9f.js">…default/assets/assets/dataViewStore-Cjq-gz9f.js</abbr>**                      | 16.4&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;5.6&nbsp;kB&nbsp;·&nbsp;0.7%&nbsp;of&nbsp;the&nbsp;build     |
| &nbsp;&nbsp;&nbsp;&nbsp;src → dataViewStore.ts + 2 more                                                                                                                      | `███████████████████░`&nbsp;96.3%&nbsp;·&nbsp;15.8&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█░░░░░░░░░░░░░░░░░░░`&nbsp;3.7%&nbsp;·&nbsp;625&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/inter-greek-ext-opsz-normal-DAGfLy4q.woff2">…sets/inter-greek-ext-opsz-normal-DAGfLy4q.woff2</abbr>**     | 15.9&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;15.9&nbsp;kB&nbsp;·&nbsp;0.6%&nbsp;of&nbsp;the&nbsp;build    |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/LibraryLayout-DLWrWqWu.js">…default/assets/assets/LibraryLayout-DLWrWqWu.js</abbr>**                      | 15.7&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;6.1&nbsp;kB&nbsp;·&nbsp;0.6%&nbsp;of&nbsp;the&nbsp;build     |
| &nbsp;&nbsp;&nbsp;&nbsp;src → LibraryPanel.vue + 4 more                                                                                                                      | `██████████████░░░░░░`&nbsp;70.6%&nbsp;·&nbsp;11.1&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/layout-list.mjs                                                                                                         | `░░░░░░░░░░░░░░░░░░░░`&nbsp;2.0%&nbsp;·&nbsp;320&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████░░░░░░░░░░░░░░░`&nbsp;27.4%&nbsp;·&nbsp;4.3&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/SessionAuthPanel-B6JXmg6O.js">…ault/assets/assets/SessionAuthPanel-B6JXmg6O.js</abbr>**                   | 15.2&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;6.1&nbsp;kB&nbsp;·&nbsp;0.6%&nbsp;of&nbsp;the&nbsp;build     |
| &nbsp;&nbsp;&nbsp;&nbsp;src → SessionAuthPanel.vue + 7 more                                                                                                                  | `██████████████░░░░░░`&nbsp;68.6%&nbsp;·&nbsp;10.5&nbsp;kB                                      |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/user-round-key.mjs                                                                                                      | `░░░░░░░░░░░░░░░░░░░░`&nbsp;1.8%&nbsp;·&nbsp;274&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;29.6%&nbsp;·&nbsp;4.5&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/inter-vietnamese-opsz-normal-CCr3bY_a.woff2">…ets/inter-vietnamese-opsz-normal-CCr3bY_a.woff2</abbr>**    | 14.1&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;14.2&nbsp;kB&nbsp;·&nbsp;0.6%&nbsp;of&nbsp;the&nbsp;build    |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/DataViewsOverview-DnslpDSE.js">…ult/assets/assets/DataViewsOverview-DnslpDSE.js</abbr>**                  | 14.1&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;5.1&nbsp;kB&nbsp;·&nbsp;0.6%&nbsp;of&nbsp;the&nbsp;build     |
| &nbsp;&nbsp;&nbsp;&nbsp;src → DataViewsOverview.vue + 1 more                                                                                                                 | `████████████░░░░░░░░`&nbsp;58.4%&nbsp;·&nbsp;8.2&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████████░░░░░░░░░░░░`&nbsp;41.6%&nbsp;·&nbsp;5.9&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/SessionMenu-C3GTd60A.js">…s/default/assets/assets/SessionMenu-C3GTd60A.js</abbr>**                        | 11.7&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;4.3&nbsp;kB&nbsp;·&nbsp;0.5%&nbsp;of&nbsp;the&nbsp;build     |
| &nbsp;&nbsp;&nbsp;&nbsp;src → SessionMenu.vue + 1 more                                                                                                                       | `█████████████░░░░░░░`&nbsp;63.7%&nbsp;·&nbsp;7.5&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/sun.mjs + 4 more                                                                                                        | `██░░░░░░░░░░░░░░░░░░`&nbsp;11.8%&nbsp;·&nbsp;1.4&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;flag-icons → flags/4x3/gb.svg + 1 more                                                                                                               | `█░░░░░░░░░░░░░░░░░░░`&nbsp;5.2%&nbsp;·&nbsp;630&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████░░░░░░░░░░░░░░░░`&nbsp;19.3%&nbsp;·&nbsp;2.3&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/DataViewsLayout-DoV-tY4M.js">…fault/assets/assets/DataViewsLayout-DoV-tY4M.js</abbr>**                    | 11.1&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;4.2&nbsp;kB&nbsp;·&nbsp;0.4%&nbsp;of&nbsp;the&nbsp;build     |
| &nbsp;&nbsp;&nbsp;&nbsp;src → DataViewsLayout.vue + 3 more                                                                                                                   | `███████████░░░░░░░░░`&nbsp;55.4%&nbsp;·&nbsp;6.2&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/save.mjs + 1 more                                                                                                       | `█░░░░░░░░░░░░░░░░░░░`&nbsp;4.1%&nbsp;·&nbsp;470&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████████░░░░░░░░░░░░`&nbsp;40.5%&nbsp;·&nbsp;4.5&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/TaskLayout-BOsw77Wz.js">…rs/default/assets/assets/TaskLayout-BOsw77Wz.js</abbr>**                         | 11.0&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;4.2&nbsp;kB&nbsp;·&nbsp;0.4%&nbsp;of&nbsp;the&nbsp;build     |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ScrollRow.vue + 3 more                                                                                                                         | `█████████████░░░░░░░`&nbsp;65.5%&nbsp;·&nbsp;7.2&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/graph-star.mjs + 1 more                                                                                                 | `██░░░░░░░░░░░░░░░░░░`&nbsp;7.9%&nbsp;·&nbsp;894&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████░░░░░░░░░░░░░░░`&nbsp;26.6%&nbsp;·&nbsp;2.9&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/TextViewer-BALSpKCw.js">…rs/default/assets/assets/TextViewer-BALSpKCw.js</abbr>**                         | 11.0&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;4.8&nbsp;kB&nbsp;·&nbsp;0.4%&nbsp;of&nbsp;the&nbsp;build     |
| &nbsp;&nbsp;&nbsp;&nbsp;reka-ui → dist/shared/useForwardExpose.js + 10 more                                                                                                  | `████████░░░░░░░░░░░░`&nbsp;38.9%&nbsp;·&nbsp;4.3&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;ohash → dist/_chunks/is-equal.mjs                                                                                                                    | `██████░░░░░░░░░░░░░░`&nbsp;27.8%&nbsp;·&nbsp;3.1&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;src → TextViewer.vue                                                                                                                                 | `███░░░░░░░░░░░░░░░░░`&nbsp;14.6%&nbsp;·&nbsp;1.6&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;@vueuse/core → dist/index.js                                                                                                                         | `█░░░░░░░░░░░░░░░░░░░`&nbsp;6.4%&nbsp;·&nbsp;718&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;@vueuse/shared → dist/index.js                                                                                                                       | `█░░░░░░░░░░░░░░░░░░░`&nbsp;4.8%&nbsp;·&nbsp;545&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█░░░░░░░░░░░░░░░░░░░`&nbsp;7.5%&nbsp;·&nbsp;846&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/SelectConnectionPanel-CgJqdO7W.js">…assets/assets/SelectConnectionPanel-CgJqdO7W.js</abbr>**              | 8.5&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;3.2&nbsp;kB&nbsp;·&nbsp;0.3%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → SelectConnectionPanel.vue + 2 more                                                                                                             | `███████████░░░░░░░░░`&nbsp;53.7%&nbsp;·&nbsp;4.6&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████░░░░░░░░░░░`&nbsp;46.3%&nbsp;·&nbsp;3.9&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/DataViewSource-DaEjoFpq.js">…efault/assets/assets/DataViewSource-DaEjoFpq.js</abbr>**                     | 8.5&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;2.7&nbsp;kB&nbsp;·&nbsp;0.3%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → DataViewSource.vue + 2 more                                                                                                                    | `████████████░░░░░░░░`&nbsp;59.9%&nbsp;·&nbsp;5.1&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/square-dashed.mjs + 1 more                                                                                              | `██░░░░░░░░░░░░░░░░░░`&nbsp;8.6%&nbsp;·&nbsp;746&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;31.5%&nbsp;·&nbsp;2.7&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/Checkbox-DQ7C1eib.js">…kers/default/assets/assets/Checkbox-DQ7C1eib.js</abbr>**                           | 8.2&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;3.3&nbsp;kB&nbsp;·&nbsp;0.3%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → SelectInput.vue + 4 more                                                                                                                       | `███████████████░░░░░`&nbsp;72.6%&nbsp;·&nbsp;5.9&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/download.mjs                                                                                                            | `░░░░░░░░░░░░░░░░░░░░`&nbsp;2.3%&nbsp;·&nbsp;191&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████░░░░░░░░░░░░░░░`&nbsp;25.1%&nbsp;·&nbsp;2.0&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/useQuery-DrmJYl45.js">…kers/default/assets/assets/useQuery-DrmJYl45.js</abbr>**                           | 7.8&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;2.8&nbsp;kB&nbsp;·&nbsp;0.3%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;@tanstack/query-core → <abbr title="build/modern/queryObserver.js">…/modern/queryObserver.js</abbr>                                                  | `███████████████░░░░░`&nbsp;77.4%&nbsp;·&nbsp;6.0&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;@tanstack/vue-query → <abbr title="build/modern/useBaseQuery.js">…ld/modern/useBaseQuery.js</abbr> + 2 more                                          | `████░░░░░░░░░░░░░░░░`&nbsp;19.3%&nbsp;·&nbsp;1.5&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█░░░░░░░░░░░░░░░░░░░`&nbsp;3.3%&nbsp;·&nbsp;263&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/PluginConnectorPanel-BhSgVfR2.js">…/assets/assets/PluginConnectorPanel-BhSgVfR2.js</abbr>**               | 7.3&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;2.3&nbsp;kB&nbsp;·&nbsp;0.3%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → PluginConnectorPanel.vue                                                                                                                       | `████████░░░░░░░░░░░░`&nbsp;42.3%&nbsp;·&nbsp;3.1&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████████████░░░░░░░░`&nbsp;57.7%&nbsp;·&nbsp;4.2&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/SelectConnectionList-D2YjUtm0.js">…/assets/assets/SelectConnectionList-D2YjUtm0.js</abbr>**               | 7.1&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;2.8&nbsp;kB&nbsp;·&nbsp;0.3%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → SelectConnectionList.vue                                                                                                                       | `██████████░░░░░░░░░░`&nbsp;49.4%&nbsp;·&nbsp;3.5&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████████░░░░░░░░░░`&nbsp;50.6%&nbsp;·&nbsp;3.6&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/SessionManageLayout-C0O0T5n6.js">…t/assets/assets/SessionManageLayout-C0O0T5n6.js</abbr>**                | 6.6&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;3.0&nbsp;kB&nbsp;·&nbsp;0.3%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → SessionManageLayout.vue + 1 more                                                                                                               | `██████████░░░░░░░░░░`&nbsp;51.0%&nbsp;·&nbsp;3.4&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████████░░░░░░░░░░`&nbsp;49.0%&nbsp;·&nbsp;3.2&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/MasterDetailPanel-B8DTCoFm.js">…ult/assets/assets/MasterDetailPanel-B8DTCoFm.js</abbr>**                  | 6.5&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;2.7&nbsp;kB&nbsp;·&nbsp;0.3%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → MasterDetailPanel.vue + 1 more                                                                                                                 | `███████████████░░░░░`&nbsp;72.9%&nbsp;·&nbsp;4.7&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████░░░░░░░░░░░░░░░`&nbsp;27.1%&nbsp;·&nbsp;1.8&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/DataViewList-7pQQo-Mr.js">…/default/assets/assets/DataViewList-7pQQo-Mr.js</abbr>**                       | 5.8&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;2.4&nbsp;kB&nbsp;·&nbsp;0.2%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → DataViewCard.vue + 1 more                                                                                                                      | `███████████░░░░░░░░░`&nbsp;55.3%&nbsp;·&nbsp;3.2&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████░░░░░░░░░░░`&nbsp;44.7%&nbsp;·&nbsp;2.6&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ConnectionPanel-C3AjMadJ.js">…fault/assets/assets/ConnectionPanel-C3AjMadJ.js</abbr>**                    | 5.8&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;2.3&nbsp;kB&nbsp;·&nbsp;0.2%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ConnectionPanel.vue + 2 more                                                                                                                   | `██████████████░░░░░░`&nbsp;69.2%&nbsp;·&nbsp;4.0&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;30.8%&nbsp;·&nbsp;1.8&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/TaskTrail-BhSGMQjm.js">…ers/default/assets/assets/TaskTrail-BhSGMQjm.js</abbr>**                          | 5.2&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.9&nbsp;kB&nbsp;·&nbsp;0.2%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → TaskTrail.vue                                                                                                                                  | `██████████████░░░░░░`&nbsp;69.1%&nbsp;·&nbsp;3.6&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;30.9%&nbsp;·&nbsp;1.6&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/dataViews-CkQyiu1q.js">…ers/default/assets/assets/dataViews-CkQyiu1q.js</abbr>**                          | 5.0&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.9&nbsp;kB&nbsp;·&nbsp;0.2%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → dataViews.ts + 1 more                                                                                                                          | `██████████████████░░`&nbsp;89.6%&nbsp;·&nbsp;4.5&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██░░░░░░░░░░░░░░░░░░`&nbsp;10.4%&nbsp;·&nbsp;529&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/EventQueryDiagram-I3KnpzZ8.js">…ult/assets/assets/EventQueryDiagram-I3KnpzZ8.js</abbr>**                  | 5.0&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;2.1&nbsp;kB&nbsp;·&nbsp;0.2%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → EventQueryDiagram.vue + 1 more                                                                                                                 | `███████████░░░░░░░░░`&nbsp;56.7%&nbsp;·&nbsp;2.8&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████░░░░░░░░░░░`&nbsp;43.3%&nbsp;·&nbsp;2.2&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/PluginPanel-DbJpMKJR.js">…s/default/assets/assets/PluginPanel-DbJpMKJR.js</abbr>**                        | 5.0&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;2.0&nbsp;kB&nbsp;·&nbsp;0.2%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → PluginPanel.vue                                                                                                                                | `██████████░░░░░░░░░░`&nbsp;51.8%&nbsp;·&nbsp;2.6&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/external-link.mjs                                                                                                       | `█░░░░░░░░░░░░░░░░░░░`&nbsp;4.1%&nbsp;·&nbsp;210&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████░░░░░░░░░░░`&nbsp;44.1%&nbsp;·&nbsp;2.2&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/_contextDiagramFocus-De7_Oi5k.js">…/assets/assets/\_contextDiagramFocus-De7_Oi5k.js</abbr>**              | 4.8&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.8&nbsp;kB&nbsp;·&nbsp;0.2%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → _eventQueryDiagram.ts + 2 more                                                                                                                 | `███████████████████░`&nbsp;96.2%&nbsp;·&nbsp;4.6&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█░░░░░░░░░░░░░░░░░░░`&nbsp;3.8%&nbsp;·&nbsp;187&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/usePluginTabs-C-iJ0deE.js">…default/assets/assets/usePluginTabs-C-iJ0deE.js</abbr>**                      | 4.7&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.4&nbsp;kB&nbsp;·&nbsp;0.2%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → usePluginTabs.ts                                                                                                                               | `░░░░░░░░░░░░░░░░░░░░`&nbsp;1.0%&nbsp;·&nbsp;49&nbsp;B                                          |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████████████████████`&nbsp;99.0%&nbsp;·&nbsp;4.7&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/index.html">…are/output/v1/workers/default/assets/index.html</abbr>**                                            | 4.7&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.8&nbsp;kB&nbsp;·&nbsp;0.2%&nbsp;of&nbsp;the&nbsp;build      |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/DataViewDiagram-f5C8YG3n.js">…fault/assets/assets/DataViewDiagram-f5C8YG3n.js</abbr>**                    | 4.4&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.8&nbsp;kB&nbsp;·&nbsp;0.2%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → DataViewDiagram.vue                                                                                                                            | `████████████████░░░░`&nbsp;78.8%&nbsp;·&nbsp;3.5&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████░░░░░░░░░░░░░░░░`&nbsp;21.2%&nbsp;·&nbsp;962&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/PaneSplitter-Y7iRiwT_.js">…/default/assets/assets/PaneSplitter-Y7iRiwT\_.js</abbr>**                      | 4.4&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.9&nbsp;kB&nbsp;·&nbsp;0.2%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → PaneSplitter.vue                                                                                                                               | `██████████████░░░░░░`&nbsp;72.5%&nbsp;·&nbsp;3.2&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;27.5%&nbsp;·&nbsp;1.2&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/NetworkDiagram-C_oyB1zv.js">…efault/assets/assets/NetworkDiagram-C_oyB1zv.js</abbr>**                     | 4.3&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.9&nbsp;kB&nbsp;·&nbsp;0.2%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → NetworkDiagram.vue + 1 more                                                                                                                    | `███████████░░░░░░░░░`&nbsp;56.0%&nbsp;·&nbsp;2.4&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/zoom-in.mjs + 2 more                                                                                                    | `███░░░░░░░░░░░░░░░░░`&nbsp;16.3%&nbsp;·&nbsp;712&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;27.8%&nbsp;·&nbsp;1.2&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/Grid-CQyFS6Lj.js">…/workers/default/assets/assets/Grid-CQyFS6Lj.js</abbr>**                               | 4.2&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.9&nbsp;kB&nbsp;·&nbsp;0.2%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → Grid.vue                                                                                                                                       | `██████████████░░░░░░`&nbsp;71.0%&nbsp;·&nbsp;3.0&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;29.0%&nbsp;·&nbsp;1.2&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/menu-KH7rY_zt.js">…/workers/default/assets/assets/menu-KH7rY_zt.js</abbr>**                               | 4.0&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.9&nbsp;kB&nbsp;·&nbsp;0.2%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → MenuContent.vue + 6 more                                                                                                                       | `███████████████░░░░░`&nbsp;74.8%&nbsp;·&nbsp;3.0&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████░░░░░░░░░░░░░░░`&nbsp;25.2%&nbsp;·&nbsp;1.0&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/SessionAboutPanel-BH5o0YEo.js">…ult/assets/assets/SessionAboutPanel-BH5o0YEo.js</abbr>**                  | 4.0&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.7&nbsp;kB&nbsp;·&nbsp;0.2%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → SessionAboutPanel.vue + 1 more                                                                                                                 | `██████░░░░░░░░░░░░░░`&nbsp;29.1%&nbsp;·&nbsp;1.2&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████████████░░░░░░`&nbsp;70.9%&nbsp;·&nbsp;2.8&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/AssistantLayout-Co0ctrXi.js">…fault/assets/assets/AssistantLayout-Co0ctrXi.js</abbr>**                    | 3.8&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.5&nbsp;kB&nbsp;·&nbsp;0.2%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → modelConfigs.ts + 3 more                                                                                                                       | `█████████████░░░░░░░`&nbsp;64.5%&nbsp;·&nbsp;2.4&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███████░░░░░░░░░░░░░`&nbsp;35.5%&nbsp;·&nbsp;1.3&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/_dataViewDiagram-Da2wordW.js">…ault/assets/assets/\_dataViewDiagram-Da2wordW.js</abbr>**                  | 3.5&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.4&nbsp;kB&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → _dataViewDiagram.ts                                                                                                                            | `████████████████████`&nbsp;98.1%&nbsp;·&nbsp;3.5&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `░░░░░░░░░░░░░░░░░░░░`&nbsp;1.9%&nbsp;·&nbsp;70&nbsp;B                                          |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/SessionAccountPanel-CpgP7krO.js">…t/assets/assets/SessionAccountPanel-CpgP7krO.js</abbr>**                | 3.3&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.2&nbsp;kB&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → SessionAccountPanel.vue                                                                                                                        | `██████████████░░░░░░`&nbsp;68.8%&nbsp;·&nbsp;2.3&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;31.2%&nbsp;·&nbsp;1.0&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/StudioDocumentPanel-buYedJin.js">…t/assets/assets/StudioDocumentPanel-buYedJin.js</abbr>**                | 3.3&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.6&nbsp;kB&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → StudioDocumentPanel.vue + 2 more                                                                                                               | `███████████░░░░░░░░░`&nbsp;57.0%&nbsp;·&nbsp;1.9&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████░░░░░░░░░░░`&nbsp;43.0%&nbsp;·&nbsp;1.4&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/OptionBar-C1fWV9FP.js">…ers/default/assets/assets/OptionBar-C1fWV9FP.js</abbr>**                          | 3.2&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.5&nbsp;kB&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → OptionPanel.vue + 2 more                                                                                                                       | `██████████████░░░░░░`&nbsp;68.6%&nbsp;·&nbsp;2.2&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;31.4%&nbsp;·&nbsp;1.0&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ComboboxInput-DULFgPl2.js">…default/assets/assets/ComboboxInput-DULFgPl2.js</abbr>**                      | 2.9&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.5&nbsp;kB&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ComboboxInput.vue                                                                                                                              | `██████████████░░░░░░`&nbsp;70.6%&nbsp;·&nbsp;2.1&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;29.4%&nbsp;·&nbsp;887&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/PresentationsPanel-DGKcKhvP.js">…lt/assets/assets/PresentationsPanel-DGKcKhvP.js</abbr>**                 | 2.9&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.5&nbsp;kB&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → PresentationsPanel.vue                                                                                                                         | `██████████████░░░░░░`&nbsp;68.8%&nbsp;·&nbsp;2.0&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;31.2%&nbsp;·&nbsp;923&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/EventQueryList-BL_Rqhpi.js">…efault/assets/assets/EventQueryList-BL_Rqhpi.js</abbr>**                     | 2.8&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.3&nbsp;kB&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → EventQueryList.vue                                                                                                                             | `█████████░░░░░░░░░░░`&nbsp;46.0%&nbsp;·&nbsp;1.3&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███████████░░░░░░░░░`&nbsp;54.0%&nbsp;·&nbsp;1.5&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ManageListItem-DZhn1Wo-.js">…efault/assets/assets/ManageListItem-DZhn1Wo-.js</abbr>**                     | 2.6&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.4&nbsp;kB&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ManageHeader.vue + 2 more                                                                                                                      | `███████████░░░░░░░░░`&nbsp;54.6%&nbsp;·&nbsp;1.4&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████░░░░░░░░░░░`&nbsp;45.4%&nbsp;·&nbsp;1.2&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/EventQueriesLayout-D1pVDFwO.js">…lt/assets/assets/EventQueriesLayout-D1pVDFwO.js</abbr>**                 | 2.4&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.1&nbsp;kB&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → EventQueriesLayout.vue                                                                                                                         | `███████████░░░░░░░░░`&nbsp;55.8%&nbsp;·&nbsp;1.4&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████░░░░░░░░░░░`&nbsp;44.2%&nbsp;·&nbsp;1.1&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/useMutation-Bma6tN2j.js">…s/default/assets/assets/useMutation-Bma6tN2j.js</abbr>**                        | 2.4&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1021&nbsp;B&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;@tanstack/query-core → <abbr title="build/modern/mutationObserver.js">…dern/mutationObserver.js</abbr>                                               | `██████████████░░░░░░`&nbsp;71.8%&nbsp;·&nbsp;1.7&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;@tanstack/vue-query → <abbr title="build/modern/useMutation.js">…ild/modern/useMutation.js</abbr>                                                    | `████░░░░░░░░░░░░░░░░`&nbsp;19.3%&nbsp;·&nbsp;474&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██░░░░░░░░░░░░░░░░░░`&nbsp;8.9%&nbsp;·&nbsp;219&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/configMonitor-Bsbp84Hi.js">…default/assets/assets/configMonitor-Bsbp84Hi.js</abbr>**                      | 2.4&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.0&nbsp;kB&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → configMonitor.ts                                                                                                                               | `██████████████████░░`&nbsp;92.4%&nbsp;·&nbsp;2.2&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██░░░░░░░░░░░░░░░░░░`&nbsp;7.6%&nbsp;·&nbsp;185&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/pwa-512x512.png">…utput/v1/workers/default/assets/pwa-512x512.png</abbr>**                                       | 2.3&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.9&nbsp;kB&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build      |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/_eventQueries-BUS9b1is.js">…default/assets/assets/\_eventQueries-BUS9b1is.js</abbr>**                     | 2.3&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;979&nbsp;B&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;src → _eventQueries.ts                                                                                                                               | `██████████████████░░`&nbsp;88.6%&nbsp;·&nbsp;2.0&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██░░░░░░░░░░░░░░░░░░`&nbsp;11.4%&nbsp;·&nbsp;267&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/useDataWindow-BSKhSOLj.js">…default/assets/assets/useDataWindow-BSKhSOLj.js</abbr>**                      | 2.3&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.2&nbsp;kB&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → useDataWindow.ts                                                                                                                               | `███████████████████░`&nbsp;94.6%&nbsp;·&nbsp;2.2&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█░░░░░░░░░░░░░░░░░░░`&nbsp;5.4%&nbsp;·&nbsp;126&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/maskable-icon-512x512.png">…orkers/default/assets/maskable-icon-512x512.png</abbr>**                             | 2.3&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.7&nbsp;kB&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build      |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/GridDetailPanel-CzQwslBe.js">…fault/assets/assets/GridDetailPanel-CzQwslBe.js</abbr>**                    | 2.0&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;901&nbsp;B&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;src → GridDetailPanel.vue                                                                                                                            | `████████████░░░░░░░░`&nbsp;62.5%&nbsp;·&nbsp;1.3&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████████░░░░░░░░░░░░`&nbsp;37.5%&nbsp;·&nbsp;779&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/_useDataViewTasks-A20UBV5J.js">…ult/assets/assets/\_useDataViewTasks-A20UBV5J.js</abbr>**                 | 2.0&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;912&nbsp;B&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;src → _useDataViewTasks.ts                                                                                                                           | `████████████░░░░░░░░`&nbsp;60.2%&nbsp;·&nbsp;1.2&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████████░░░░░░░░░░░░`&nbsp;39.8%&nbsp;·&nbsp;817&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ScrollEndButtons-DzxH3WYL.js">…ault/assets/assets/ScrollEndButtons-DzxH3WYL.js</abbr>**                   | 1.9&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;848&nbsp;B&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ScrollEndButtons.vue                                                                                                                           | `███████████░░░░░░░░░`&nbsp;52.7%&nbsp;·&nbsp;1015&nbsp;B                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████░░░░░░░░░░░`&nbsp;47.3%&nbsp;·&nbsp;911&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/TextInput-DyOjdO5f.js">…ers/default/assets/assets/TextInput-DyOjdO5f.js</abbr>**                          | 1.8&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;1.1&nbsp;kB&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build      |
| &nbsp;&nbsp;&nbsp;&nbsp;src → TextInput.vue                                                                                                                                  | `██████████████░░░░░░`&nbsp;68.3%&nbsp;·&nbsp;1.3&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;31.7%&nbsp;·&nbsp;595&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/GuestWorkNotice-B6eT0_UG.js">…fault/assets/assets/GuestWorkNotice-B6eT0_UG.js</abbr>**                    | 1.7&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;962&nbsp;B&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;src → GuestWorkNotice.vue                                                                                                                            | `████████░░░░░░░░░░░░`&nbsp;38.4%&nbsp;·&nbsp;686&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████████████░░░░░░░░`&nbsp;61.6%&nbsp;·&nbsp;1.1&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/storeUse-CkxawFOQ.js">…kers/default/assets/assets/storeUse-CkxawFOQ.js</abbr>**                           | 1.7&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;894&nbsp;B&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;src → engine.ts + 1 more                                                                                                                             | `██████████████████░░`&nbsp;90.7%&nbsp;·&nbsp;1.5&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██░░░░░░░░░░░░░░░░░░`&nbsp;9.3%&nbsp;·&nbsp;159&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/monitorSocket-Dkxtk6jg.js">…default/assets/assets/monitorSocket-Dkxtk6jg.js</abbr>**                      | 1.6&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;882&nbsp;B&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;src → monitorSocket.ts                                                                                                                               | `███████████████████░`&nbsp;94.3%&nbsp;·&nbsp;1.6&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█░░░░░░░░░░░░░░░░░░░`&nbsp;5.7%&nbsp;·&nbsp;96&nbsp;B                                          |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ContextEntityDiagramPanel-pRxngr2c.js">…ts/assets/ContextEntityDiagramPanel-pRxngr2c.js</abbr>**          | 1.6&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;600&nbsp;B&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ContextEntityDiagramPanel.vue                                                                                                                  | `████████████████░░░░`&nbsp;81.0%&nbsp;·&nbsp;1.3&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████░░░░░░░░░░░░░░░░`&nbsp;19.0%&nbsp;·&nbsp;318&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/_headers">…flare/output/v1/workers/default/assets/\_headers</abbr>**                                             | 1.4&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;738&nbsp;B&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/EmptyPlaceholder-D1uOM2C3.js">…ault/assets/assets/EmptyPlaceholder-D1uOM2C3.js</abbr>**                   | 1.3&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;775&nbsp;B&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;src → EmptyPlaceholder.vue                                                                                                                           | `███████████░░░░░░░░░`&nbsp;53.3%&nbsp;·&nbsp;726&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████░░░░░░░░░░░`&nbsp;46.7%&nbsp;·&nbsp;635&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/dataViewLoads-BO-YjSQL.js">…default/assets/assets/dataViewLoads-BO-YjSQL.js</abbr>**                      | 1.3&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;546&nbsp;B&nbsp;·&nbsp;0.1%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;src → dataViewLoads.ts                                                                                                                               | `██████████████████░░`&nbsp;90.8%&nbsp;·&nbsp;1.2&nbsp;kB                                       |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██░░░░░░░░░░░░░░░░░░`&nbsp;9.2%&nbsp;·&nbsp;123&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ManagePersonalDetailsPanel-BgrGcrut.js">…s/assets/ManagePersonalDetailsPanel-BgrGcrut.js</abbr>**         | 1.2&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;320&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ManagePersonalDetailsPanel.vue                                                                                                                 | `█░░░░░░░░░░░░░░░░░░░`&nbsp;4.7%&nbsp;·&nbsp;59&nbsp;B                                          |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███████████████████░`&nbsp;95.3%&nbsp;·&nbsp;1.2&nbsp;kB                                       |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/RetrievalGate-CMAk1LNj.js">…default/assets/assets/RetrievalGate-CMAk1LNj.js</abbr>**                      | 1.1&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;710&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;src → RetrievalGate.vue                                                                                                                              | `█████████░░░░░░░░░░░`&nbsp;44.3%&nbsp;·&nbsp;520&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███████████░░░░░░░░░`&nbsp;55.7%&nbsp;·&nbsp;653&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ContextDiagramPanel-4JHg2d2P.js">…t/assets/assets/ContextDiagramPanel-4JHg2d2P.js</abbr>**                | 1.1&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;692&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ContextDiagramPanel.vue                                                                                                                        | `███████████░░░░░░░░░`&nbsp;54.8%&nbsp;·&nbsp;634&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████░░░░░░░░░░░`&nbsp;45.2%&nbsp;·&nbsp;523&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/PillSegment-CukUMKKc.js">…s/default/assets/assets/PillSegment-CukUMKKc.js</abbr>**                        | 1.1&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;592&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;src → PillSegment.vue                                                                                                                                | `████████████░░░░░░░░`&nbsp;59.5%&nbsp;·&nbsp;688&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████████░░░░░░░░░░░░`&nbsp;40.5%&nbsp;·&nbsp;469&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/itemIcon-DIRKUfTd.js">…kers/default/assets/assets/itemIcon-DIRKUfTd.js</abbr>**                           | 1.1&nbsp;kB&nbsp;·&nbsp;gzip&nbsp;597&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/sheet.mjs + 1 more                                                                                                      | `███████████░░░░░░░░░`&nbsp;54.1%&nbsp;·&nbsp;587&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → itemIcon.ts                                                                                                                                    | `██████░░░░░░░░░░░░░░`&nbsp;32.2%&nbsp;·&nbsp;350&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███░░░░░░░░░░░░░░░░░`&nbsp;13.7%&nbsp;·&nbsp;149&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/user-cog-BH90uJ-e.js">…kers/default/assets/assets/user-cog-BH90uJ-e.js</abbr>**                           | 1010&nbsp;B&nbsp;·&nbsp;gzip&nbsp;475&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/user-cog.mjs + 1 more                                                                                                   | `███████████████████░`&nbsp;93.8%&nbsp;·&nbsp;947&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█░░░░░░░░░░░░░░░░░░░`&nbsp;6.2%&nbsp;·&nbsp;63&nbsp;B                                          |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/SelectPlaceholder-Dx1CZy6e.js">…ult/assets/assets/SelectPlaceholder-Dx1CZy6e.js</abbr>**                  | 1008&nbsp;B&nbsp;·&nbsp;gzip&nbsp;598&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build       |
| &nbsp;&nbsp;&nbsp;&nbsp;src → SelectPlaceholder.vue + 1 more                                                                                                                 | `███░░░░░░░░░░░░░░░░░`&nbsp;14.8%&nbsp;·&nbsp;149&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████████████░░░`&nbsp;85.2%&nbsp;·&nbsp;859&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/favicon.svg">…re/output/v1/workers/default/assets/favicon.svg</abbr>**                                           | 916&nbsp;B&nbsp;·&nbsp;gzip&nbsp;455&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/pwa-192x192.png">…utput/v1/workers/default/assets/pwa-192x192.png</abbr>**                                       | 902&nbsp;B&nbsp;·&nbsp;gzip&nbsp;925&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assistantWithStyles.svg">…/workers/default/assets/assistantWithStyles.svg</abbr>**                               | 891&nbsp;B&nbsp;·&nbsp;gzip&nbsp;437&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/accountMonitor-CnRnr2l2.js">…efault/assets/assets/accountMonitor-CnRnr2l2.js</abbr>**                     | 886&nbsp;B&nbsp;·&nbsp;gzip&nbsp;524&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → accountMonitor.ts                                                                                                                              | `████████████████░░░░`&nbsp;81.4%&nbsp;·&nbsp;721&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████░░░░░░░░░░░░░░░░`&nbsp;18.6%&nbsp;·&nbsp;165&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/maskable-icon-192x192.png">…orkers/default/assets/maskable-icon-192x192.png</abbr>**                             | 801&nbsp;B&nbsp;·&nbsp;gzip&nbsp;784&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/apple-touch-icon-180x180.png">…ers/default/assets/apple-touch-icon-180x180.png</abbr>**                          | 777&nbsp;B&nbsp;·&nbsp;gzip&nbsp;772&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/PillButton-CcQEAZCp.js">…rs/default/assets/assets/PillButton-CcQEAZCp.js</abbr>**                         | 773&nbsp;B&nbsp;·&nbsp;gzip&nbsp;477&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → PillButton.vue                                                                                                                                 | `██████████░░░░░░░░░░`&nbsp;50.1%&nbsp;·&nbsp;387&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████████░░░░░░░░░░`&nbsp;49.9%&nbsp;·&nbsp;386&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ContextDimensionDiagramPanel-C-MgJFaT.js">…assets/ContextDimensionDiagramPanel-C-MgJFaT.js</abbr>**       | 770&nbsp;B&nbsp;·&nbsp;gzip&nbsp;427&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ContextDimensionDiagramPanel.vue                                                                                                               | `███████████░░░░░░░░░`&nbsp;53.0%&nbsp;·&nbsp;408&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████░░░░░░░░░░░`&nbsp;47.0%&nbsp;·&nbsp;362&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/assistantHandoff-CAaLVdpy.js">…ault/assets/assets/assistantHandoff-CAaLVdpy.js</abbr>**                   | 747&nbsp;B&nbsp;·&nbsp;gzip&nbsp;389&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → assistantHandoff.ts                                                                                                                            | `████████████████░░░░`&nbsp;82.2%&nbsp;·&nbsp;614&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████░░░░░░░░░░░░░░░░`&nbsp;17.8%&nbsp;·&nbsp;133&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/Tag-BNEv3hJB.js">…1/workers/default/assets/assets/Tag-BNEv3hJB.js</abbr>**                                | 690&nbsp;B&nbsp;·&nbsp;gzip&nbsp;391&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → Tag.vue                                                                                                                                        | `███████████████░░░░░`&nbsp;75.4%&nbsp;·&nbsp;520&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████░░░░░░░░░░░░░░░`&nbsp;24.6%&nbsp;·&nbsp;170&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assistant.svg">…/output/v1/workers/default/assets/assistant.svg</abbr>**                                         | 687&nbsp;B&nbsp;·&nbsp;gzip&nbsp;352&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/useMarkedTool-DRxLST54.js">…default/assets/assets/useMarkedTool-DRxLST54.js</abbr>**                      | 607&nbsp;B&nbsp;·&nbsp;gzip&nbsp;372&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → useMarkedTool.ts                                                                                                                               | `████████████████░░░░`&nbsp;78.6%&nbsp;·&nbsp;477&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████░░░░░░░░░░░░░░░░`&nbsp;21.4%&nbsp;·&nbsp;130&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/PendingLabel-DxZGne7I.js">…/default/assets/assets/PendingLabel-DxZGne7I.js</abbr>**                       | 600&nbsp;B&nbsp;·&nbsp;gzip&nbsp;424&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → PendingLabel.vue                                                                                                                               | `████████████░░░░░░░░`&nbsp;59.7%&nbsp;·&nbsp;358&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████████░░░░░░░░░░░░`&nbsp;40.3%&nbsp;·&nbsp;242&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/HomeIcon-BtVy3-Bn.js">…kers/default/assets/assets/HomeIcon-BtVy3-Bn.js</abbr>**                           | 577&nbsp;B&nbsp;·&nbsp;gzip&nbsp;377&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → HomeIcon.vue                                                                                                                                   | `██████████░░░░░░░░░░`&nbsp;49.2%&nbsp;·&nbsp;284&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████████░░░░░░░░░░`&nbsp;50.8%&nbsp;·&nbsp;293&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/favicon.ico">…re/output/v1/workers/default/assets/favicon.ico</abbr>**                                           | 571&nbsp;B&nbsp;·&nbsp;gzip&nbsp;594&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/manifest.webmanifest">…/v1/workers/default/assets/manifest.webmanifest</abbr>**                                  | 561&nbsp;B&nbsp;·&nbsp;gzip&nbsp;247&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/usePluginsRoute-CZlKLrq8.js">…fault/assets/assets/usePluginsRoute-CZlKLrq8.js</abbr>**                    | 509&nbsp;B&nbsp;·&nbsp;gzip&nbsp;342&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → usePluginsRoute.ts                                                                                                                             | `█████████████████░░░`&nbsp;83.1%&nbsp;·&nbsp;423&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███░░░░░░░░░░░░░░░░░`&nbsp;16.9%&nbsp;·&nbsp;86&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/cable-kLJJsfyA.js">…workers/default/assets/assets/cable-kLJJsfyA.js</abbr>**                              | 504&nbsp;B&nbsp;·&nbsp;gzip&nbsp;275&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/cable.mjs                                                                                                               | `██████████████████░░`&nbsp;89.9%&nbsp;·&nbsp;453&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██░░░░░░░░░░░░░░░░░░`&nbsp;10.1%&nbsp;·&nbsp;51&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/DataAppsPanel-Dy52u8eA.js">…default/assets/assets/DataAppsPanel-Dy52u8eA.js</abbr>**                      | 498&nbsp;B&nbsp;·&nbsp;gzip&nbsp;340&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → DataAppsPanel.vue                                                                                                                              | `████████░░░░░░░░░░░░`&nbsp;37.8%&nbsp;·&nbsp;188&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████████████░░░░░░░░`&nbsp;62.2%&nbsp;·&nbsp;310&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/pwa-64x64.png">…/output/v1/workers/default/assets/pwa-64x64.png</abbr>**                                         | 489&nbsp;B&nbsp;·&nbsp;gzip&nbsp;512&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ManagePreferencesPanel-BVKin2NF.js">…ssets/assets/ManagePreferencesPanel-BVKin2NF.js</abbr>**             | 468&nbsp;B&nbsp;·&nbsp;gzip&nbsp;321&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ManagePreferencesPanel.vue                                                                                                                     | `███████░░░░░░░░░░░░░`&nbsp;35.9%&nbsp;·&nbsp;168&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████████░░░░░░░`&nbsp;64.1%&nbsp;·&nbsp;300&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/PluginPresenterPanel-CenyaUjs.js">…/assets/assets/PluginPresenterPanel-CenyaUjs.js</abbr>**               | 446&nbsp;B&nbsp;·&nbsp;gzip&nbsp;259&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → PluginPresenterPanel.vue                                                                                                                       | `██████░░░░░░░░░░░░░░`&nbsp;29.6%&nbsp;·&nbsp;132&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████████████░░░░░░`&nbsp;70.4%&nbsp;·&nbsp;314&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/PluginCookbookPanel-D-qjVQAZ.js">…t/assets/assets/PluginCookbookPanel-D-qjVQAZ.js</abbr>**                | 445&nbsp;B&nbsp;·&nbsp;gzip&nbsp;260&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → PluginCookbookPanel.vue                                                                                                                        | `██████░░░░░░░░░░░░░░`&nbsp;29.7%&nbsp;·&nbsp;132&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████████████░░░░░░`&nbsp;70.3%&nbsp;·&nbsp;313&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/PluginToolPanel-BFVJJuLr.js">…fault/assets/assets/PluginToolPanel-BFVJJuLr.js</abbr>**                    | 424&nbsp;B&nbsp;·&nbsp;gzip&nbsp;244&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → PluginToolPanel.vue                                                                                                                            | `█████░░░░░░░░░░░░░░░`&nbsp;27.1%&nbsp;·&nbsp;115&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███████████████░░░░░`&nbsp;72.9%&nbsp;·&nbsp;309&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/BusyBar-BcHpU1J3.js">…rkers/default/assets/assets/BusyBar-BcHpU1J3.js</abbr>**                            | 399&nbsp;B&nbsp;·&nbsp;gzip&nbsp;298&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → BusyBar.vue                                                                                                                                    | `███████████░░░░░░░░░`&nbsp;54.9%&nbsp;·&nbsp;219&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████░░░░░░░░░░░`&nbsp;45.1%&nbsp;·&nbsp;180&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/arrow-right-to-line-B4NbmjP7.js">…t/assets/assets/arrow-right-to-line-B4NbmjP7.js</abbr>**                | 398&nbsp;B&nbsp;·&nbsp;gzip&nbsp;251&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → <abbr title="dist/esm/icons/arrow-left-from-line.mjs">…sm/icons/arrow-left-from-line.mjs</abbr> + 1 more                               | `█████████████████░░░`&nbsp;84.2%&nbsp;·&nbsp;335&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███░░░░░░░░░░░░░░░░░`&nbsp;15.8%&nbsp;·&nbsp;63&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/network-MRTmoL5_.js">…rkers/default/assets/assets/network-MRTmoL5\_.js</abbr>**                           | 394&nbsp;B&nbsp;·&nbsp;gzip&nbsp;242&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/network.mjs                                                                                                             | `█████████████████░░░`&nbsp;87.1%&nbsp;·&nbsp;343&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███░░░░░░░░░░░░░░░░░`&nbsp;12.9%&nbsp;·&nbsp;51&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/square-pen-DRea16pd.js">…rs/default/assets/assets/square-pen-DRea16pd.js</abbr>**                         | 370&nbsp;B&nbsp;·&nbsp;gzip&nbsp;269&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/square-pen.mjs                                                                                                          | `█████████████████░░░`&nbsp;86.2%&nbsp;·&nbsp;319&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███░░░░░░░░░░░░░░░░░`&nbsp;13.8%&nbsp;·&nbsp;51&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/worker.config.json">…re/output/v1/workers/default/worker.config.json</abbr>**                                           | 360&nbsp;B&nbsp;·&nbsp;gzip&nbsp;260&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/dataViewFocus-CwJiLHYT.js">…default/assets/assets/dataViewFocus-CwJiLHYT.js</abbr>**                      | 341&nbsp;B&nbsp;·&nbsp;gzip&nbsp;233&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → dataViewFocus.ts                                                                                                                               | `███████████████████░`&nbsp;93.5%&nbsp;·&nbsp;319&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█░░░░░░░░░░░░░░░░░░░`&nbsp;6.5%&nbsp;·&nbsp;22&nbsp;B                                          |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ManageListLabel-DgaMNtmi.js">…fault/assets/assets/ManageListLabel-DgaMNtmi.js</abbr>**                    | 313&nbsp;B&nbsp;·&nbsp;gzip&nbsp;241&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ManageListLabel.vue                                                                                                                            | `██░░░░░░░░░░░░░░░░░░`&nbsp;8.6%&nbsp;·&nbsp;27&nbsp;B                                          |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████████████████░░`&nbsp;91.4%&nbsp;·&nbsp;286&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ManageSubscriptionPanel-pEaqAooc.js">…sets/assets/ManageSubscriptionPanel-pEaqAooc.js</abbr>**            | 312&nbsp;B&nbsp;·&nbsp;gzip&nbsp;254&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ManageSubscriptionPanel.vue                                                                                                                    | `█████████░░░░░░░░░░░`&nbsp;45.5%&nbsp;·&nbsp;142&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███████████░░░░░░░░░`&nbsp;54.5%&nbsp;·&nbsp;170&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ManageDataServiceTokensPanel-Dt9Gai3Y.js">…assets/ManageDataServiceTokensPanel-Dt9Gai3Y.js</abbr>**       | 309&nbsp;B&nbsp;·&nbsp;gzip&nbsp;251&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ManageDataServiceTokensPanel.vue                                                                                                               | `█████████░░░░░░░░░░░`&nbsp;45.0%&nbsp;·&nbsp;139&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███████████░░░░░░░░░`&nbsp;55.0%&nbsp;·&nbsp;170&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/link-CLliBuls.js">…/workers/default/assets/assets/link-CLliBuls.js</abbr>**                               | 304&nbsp;B&nbsp;·&nbsp;gzip&nbsp;221&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/link.mjs                                                                                                                | `█████████████████░░░`&nbsp;83.2%&nbsp;·&nbsp;253&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███░░░░░░░░░░░░░░░░░`&nbsp;16.8%&nbsp;·&nbsp;51&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/rolldown-runtime-DRW34idl.js">…ault/assets/assets/rolldown-runtime-DRW34idl.js</abbr>**                   | 299&nbsp;B&nbsp;·&nbsp;gzip&nbsp;232&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/GenerateTokenPanel-BH9z4vm_.js">…lt/assets/assets/GenerateTokenPanel-BH9z4vm\_.js</abbr>**                | 298&nbsp;B&nbsp;·&nbsp;gzip&nbsp;244&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → GenerateTokenPanel.vue                                                                                                                         | `█████████░░░░░░░░░░░`&nbsp;43.0%&nbsp;·&nbsp;128&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███████████░░░░░░░░░`&nbsp;57.0%&nbsp;·&nbsp;170&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ManageSessionsPanel-BsP8O-oa.js">…t/assets/assets/ManageSessionsPanel-BsP8O-oa.js</abbr>**                | 298&nbsp;B&nbsp;·&nbsp;gzip&nbsp;244&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ManageSessionsPanel.vue                                                                                                                        | `█████████░░░░░░░░░░░`&nbsp;43.0%&nbsp;·&nbsp;128&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███████████░░░░░░░░░`&nbsp;57.0%&nbsp;·&nbsp;170&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/DeleteAccountPanel-CJVLd0j_.js">…lt/assets/assets/DeleteAccountPanel-CJVLd0j\_.js</abbr>**                | 297&nbsp;B&nbsp;·&nbsp;gzip&nbsp;243&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → DeleteAccountPanel.vue                                                                                                                         | `█████████░░░░░░░░░░░`&nbsp;42.8%&nbsp;·&nbsp;127&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███████████░░░░░░░░░`&nbsp;57.2%&nbsp;·&nbsp;170&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ManageAccessPanel-RRm9A61W.js">…ult/assets/assets/ManageAccessPanel-RRm9A61W.js</abbr>**                  | 296&nbsp;B&nbsp;·&nbsp;gzip&nbsp;243&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → ManageAccessPanel.vue                                                                                                                          | `█████████░░░░░░░░░░░`&nbsp;42.6%&nbsp;·&nbsp;126&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███████████░░░░░░░░░`&nbsp;57.4%&nbsp;·&nbsp;170&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/file-CDrb5fDZ.js">…/workers/default/assets/assets/file-CDrb5fDZ.js</abbr>**                               | 280&nbsp;B&nbsp;·&nbsp;gzip&nbsp;217&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/file.mjs                                                                                                                | `████████████████░░░░`&nbsp;81.8%&nbsp;·&nbsp;229&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████░░░░░░░░░░░░░░░░`&nbsp;18.2%&nbsp;·&nbsp;51&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/bundle/index.js">…flare/output/v1/workers/default/bundle/index.js</abbr>**                                              | 269&nbsp;B&nbsp;·&nbsp;gzip&nbsp;209&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/ellipsis-Du2Ns0_9.js">…kers/default/assets/assets/ellipsis-Du2Ns0_9.js</abbr>**                           | 264&nbsp;B&nbsp;·&nbsp;gzip&nbsp;187&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/ellipsis.mjs                                                                                                            | `████████████████░░░░`&nbsp;80.7%&nbsp;·&nbsp;213&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████░░░░░░░░░░░░░░░░`&nbsp;19.3%&nbsp;·&nbsp;51&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/StudioDetailLayout--dYvCHu9.js">…lt/assets/assets/StudioDetailLayout--dYvCHu9.js</abbr>**                 | 259&nbsp;B&nbsp;·&nbsp;gzip&nbsp;212&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → StudioDetailLayout.vue                                                                                                                         | `███░░░░░░░░░░░░░░░░░`&nbsp;13.9%&nbsp;·&nbsp;36&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████████████░░░`&nbsp;86.1%&nbsp;·&nbsp;223&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/StudioListLayout-DjdgT0cj.js">…ault/assets/assets/StudioListLayout-DjdgT0cj.js</abbr>**                   | 255&nbsp;B&nbsp;·&nbsp;gzip&nbsp;210&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → StudioListLayout.vue                                                                                                                           | `███░░░░░░░░░░░░░░░░░`&nbsp;14.1%&nbsp;·&nbsp;36&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████████████░░░`&nbsp;85.9%&nbsp;·&nbsp;219&nbsp;B                                        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/folder-BNPXNAhb.js">…orkers/default/assets/assets/folder-BNPXNAhb.js</abbr>**                             | 238&nbsp;B&nbsp;·&nbsp;gzip&nbsp;196&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/folder.mjs                                                                                                              | `████████████████░░░░`&nbsp;78.6%&nbsp;·&nbsp;187&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████░░░░░░░░░░░░░░░░`&nbsp;21.4%&nbsp;·&nbsp;51&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/gridDetail-r4dt_N8V.js">…rs/default/assets/assets/gridDetail-r4dt_N8V.js</abbr>**                         | 223&nbsp;B&nbsp;·&nbsp;gzip&nbsp;173&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → gridDetail.ts                                                                                                                                  | `██████████████░░░░░░`&nbsp;69.1%&nbsp;·&nbsp;154&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;30.9%&nbsp;·&nbsp;69&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/search-BV2Te46b.js">…orkers/default/assets/assets/search-BV2Te46b.js</abbr>**                             | 184&nbsp;B&nbsp;·&nbsp;gzip&nbsp;173&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/search.mjs                                                                                                              | `██████████████░░░░░░`&nbsp;72.3%&nbsp;·&nbsp;133&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;27.7%&nbsp;·&nbsp;51&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/tools-BZ4ieNru.js">…workers/default/assets/assets/tools-BZ4ieNru.js</abbr>**                              | 181&nbsp;B&nbsp;·&nbsp;gzip&nbsp;165&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → tools.ts                                                                                                                                       | `███████████░░░░░░░░░`&nbsp;56.9%&nbsp;·&nbsp;103&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `█████████░░░░░░░░░░░`&nbsp;43.1%&nbsp;·&nbsp;78&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/arrow-down-BsR15V9A.js">…rs/default/assets/assets/arrow-down-BsR15V9A.js</abbr>**                         | 175&nbsp;B&nbsp;·&nbsp;gzip&nbsp;165&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/arrow-down.mjs                                                                                                          | `██████████████░░░░░░`&nbsp;70.9%&nbsp;·&nbsp;124&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;29.1%&nbsp;·&nbsp;51&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/arrow-left-BXNAlj5k.js">…rs/default/assets/assets/arrow-left-BXNAlj5k.js</abbr>**                         | 175&nbsp;B&nbsp;·&nbsp;gzip&nbsp;168&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/arrow-left.mjs                                                                                                          | `██████████████░░░░░░`&nbsp;70.9%&nbsp;·&nbsp;124&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;29.1%&nbsp;·&nbsp;51&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/arrow-up-8w1o62bm.js">…kers/default/assets/assets/arrow-up-8w1o62bm.js</abbr>**                           | 172&nbsp;B&nbsp;·&nbsp;gzip&nbsp;165&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/arrow-up.mjs                                                                                                            | `██████████████░░░░░░`&nbsp;70.3%&nbsp;·&nbsp;121&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;29.7%&nbsp;·&nbsp;51&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/plus-DaqZKJsf.js">…/workers/default/assets/assets/plus-DaqZKJsf.js</abbr>**                               | 163&nbsp;B&nbsp;·&nbsp;gzip&nbsp;156&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/plus.mjs                                                                                                                | `██████████████░░░░░░`&nbsp;68.7%&nbsp;·&nbsp;112&nbsp;B                                        |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████░░░░░░░░░░░░░░`&nbsp;31.3%&nbsp;·&nbsp;51&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/itemStepTrail-nPXpQOGa.js">…default/assets/assets/itemStepTrail-nPXpQOGa.js</abbr>**                      | 158&nbsp;B&nbsp;·&nbsp;gzip&nbsp;147&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;src → itemStepTrail.ts                                                                                                                               | `██████████░░░░░░░░░░`&nbsp;50.0%&nbsp;·&nbsp;79&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `██████████░░░░░░░░░░`&nbsp;50.0%&nbsp;·&nbsp;79&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/chevron-left-CnBg-ukg.js">…/default/assets/assets/chevron-left-CnBg-ukg.js</abbr>**                       | 140&nbsp;B&nbsp;·&nbsp;gzip&nbsp;149&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/chevron-left.mjs                                                                                                        | `█████████████░░░░░░░`&nbsp;63.6%&nbsp;·&nbsp;89&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███████░░░░░░░░░░░░░`&nbsp;36.4%&nbsp;·&nbsp;51&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/chevron-right-CZD-FMcg.js">…default/assets/assets/chevron-right-CZD-FMcg.js</abbr>**                      | 140&nbsp;B&nbsp;·&nbsp;gzip&nbsp;147&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/chevron-right.mjs                                                                                                       | `█████████████░░░░░░░`&nbsp;63.6%&nbsp;·&nbsp;89&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `███████░░░░░░░░░░░░░`&nbsp;36.4%&nbsp;·&nbsp;51&nbsp;B                                         |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/check-BMgF00wX.js">…workers/default/assets/assets/check-BMgF00wX.js</abbr>**                              | 134&nbsp;B&nbsp;·&nbsp;gzip&nbsp;146&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| &nbsp;&nbsp;&nbsp;&nbsp;@lucide/vue → dist/esm/icons/check.mjs                                                                                                               | `████████████░░░░░░░░`&nbsp;61.9%&nbsp;·&nbsp;83&nbsp;B                                         |
| &nbsp;&nbsp;&nbsp;&nbsp;(bundler output, whitespace & JSON)                                                                                                                  | `████████░░░░░░░░░░░░`&nbsp;38.1%&nbsp;·&nbsp;51&nbsp;B                                         |
| **.cloudflare/output/v1/config.json**                                                                                                                                        | 120&nbsp;B&nbsp;·&nbsp;gzip&nbsp;123&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build        |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/assets/_plugin-vue_export-helper-BDNMzG2s.js">…ts/assets/\_plugin-vue_export-helper-BDNMzG2s.js</abbr>**         | 84&nbsp;B&nbsp;·&nbsp;gzip&nbsp;99&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build          |
| **<abbr title=".cloudflare/output/v1/workers/default/assets/robots.txt">…are/output/v1/workers/default/assets/robots.txt</abbr>**                                            | 24&nbsp;B&nbsp;·&nbsp;gzip&nbsp;44&nbsp;B&nbsp;·&nbsp;0.0%&nbsp;of&nbsp;the&nbsp;build          |

Bars show each row's share of its output file.

A file with no rows beneath it is shipped as it is, such as WebAssembly, so it has no breakdown. Source maps and type declarations are left out.

- n more = the row also holds n more files from the same package or folder, each no larger than the one named. A package can appear under several output files, each holding different files, never the same file twice.

(bundler output, whitespace & JSON) = bytes Sonda can't trace to a source file: whitespace (indentation and line breaks), code the bundler generates (region comments, the combined import/export lines, its small runtime helper and wrappers), and imported JSON such as `config.json`, which the bundler doesn't map. The JSON and the generated code are real bytes that ship; the whitespace mostly disappears once compressed.

<!-- BUNDLE_END -->

<!-- QUALITY_SECURITY_START -->

## Quality & Security

This section is updated each time `npm run document` is run. Settings come from the repository's workflow files and GitHub. Test coverage and the Fallow score are measured at the same time.

### Testing

| Check                | Status | What it does                                                                                                                                                                       |
| :------------------- | :----- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit tests           | ✅ On  | [Vitest](https://vitest.dev) runs the unit tests. Part of the [CI workflow](https://github.com/dpuse/dpuse-app/actions/workflows/ci.yml) on every push and pull request to `main`. |
| Property-based tests | ❌ Off | [fast-check](https://fast-check.dev) runs many random inputs per test to find edge cases, alongside the unit tests.                                                                |
| Test coverage        | ✅ On  | [Vitest's V8 coverage](https://vitest.dev/guide/coverage) measures the share of source lines the unit tests run.                                                                   |

### Code Quality

| Check         | Status | What it does                                                                                                                                                                                                                                                                                               |
| :------------ | :----- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Linting       | ✅ On  | [ESLint](https://eslint.org) checks the code for errors and style problems, and the [TypeScript](https://www.typescriptlang.org/) compiler type-checks the whole project. Part of the [CI workflow](https://github.com/dpuse/dpuse-app/actions/workflows/ci.yml) on every push and pull request to `main`. |
| Code analysis | ❌ Off | [SonarCloud](https://sonarcloud.io) checks every push for bugs, code smells and vulnerabilities.                                                                                                                                                                                                           |

### Security Analysis

| Check           | Status | What it does                                                                                                                                                                                                      |
| :-------------- | :----- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Push protection | ✅ On  | [GitHub push protection](https://docs.github.com/en/code-security/secret-scanning/push-protection-for-repositories-and-organizations) blocks pushes that contain credentials.                                     |
| Static analysis | ✅ On  | [GitHub CodeQL](https://codeql.github.com) scans GitHub Actions and JavaScript/TypeScript for security vulnerabilities, using the extended security queries, on every push and pull request to `main` and weekly. |
| Secret scanning | ✅ On  | [GitHub secret scanning](https://docs.github.com/en/code-security/secret-scanning) detects credentials, such as API keys and tokens, committed to the repository.                                                 |

### Dependencies

| Check               | Status | What it does                                                                                                                                                                                                                                                                                                     |
| :------------------ | :----- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vulnerability audit | ✅ On  | [npm audit](https://docs.npmjs.com/cli/commands/npm-audit) fails when a shipped dependency has any known vulnerability, or a development dependency has a high or critical one. Part of the [CI workflow](https://github.com/dpuse/dpuse-app/actions/workflows/ci.yml) on every push and pull request to `main`. |
| Supply chain risk   | ✅ On  | [Socket.dev](https://socket.dev) flags malicious packages, typosquatting and suspicious behaviour that may not yet have a CVE.                                                                                                                                                                                   |
| Security alerts     | ✅ On  | [GitHub Dependabot](https://docs.github.com/en/code-security/dependabot) alerts when a dependency has a known vulnerability, using the GitHub Advisory Database.                                                                                                                                                 |
| Dependency updates  | ❌ Off | [GitHub Dependabot](https://docs.github.com/en/code-security/dependabot) can open pull requests for new and vulnerable dependency versions. Dependencies are updated by hand with `npm run check` instead.                                                                                                       |

### OpenSSF 🚧

[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/dpuse/dpuse-app/badge)](https://scorecard.dev/viewer/?uri=github.com/dpuse/dpuse-app)

This project is working towards the [OpenSSF Best Practices](https://www.bestpractices.dev) Passing badge, a self-certification covering security policy, vulnerability reporting, build processes, code quality, and more. Currently the [OpenSSF Scorecard](https://scorecard.dev) provides an independent automated assessment of the project's security practices and is an ongoing area of improvement.

### Reporting Vulnerabilities

Please do not open public GitHub issues for security vulnerabilities. Use [GitHub private vulnerability reporting](https://github.com/dpuse/dpuse-app/security/advisories/new) instead. See [SECURITY.md](./SECURITY.md) for the full disclosure policy, contact details, and expected response times.

<!-- QUALITY_SECURITY_END -->

<!-- CONTRIBUTING_LICENSE_START -->

## Contributing

This repository is maintained solely by its owner and does not, at present, accept external contributions.

For security vulnerabilities, see [Reporting Vulnerabilities](#reporting-vulnerabilities). For bugs, inconsistencies, or other feedback, [open a GitHub issue](https://github.com/dpuse/dpuse-app/issues) — feedback is read, but responses and fixes are at the maintainer's discretion.

## License

This project is licensed under the MIT License, permitting free use, modification, and distribution.

[MIT](./LICENSE) © 2026 Jonathan Terrell

<!-- CONTRIBUTING_LICENSE_END -->
