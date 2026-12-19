# Kotoba no Niwa · Technical guide

[简体中文](TECHNICAL.md) · **English**

[User guide](../README.en.md) · [Personal deployment](DEPLOY.en.md) · [Notion setup](NOTION_SETUP.en.md) · [Export and recovery](#export-and-recovery) · [Testing and deployment](#testing-and-deployment)

> [The author’s site](https://mdw771.github.io/kotoba-no-niwa/) is for demos only. For everyday use, [publish your own GitHub Pages site](DEPLOY.en.md) and enter your Notion token only there.

Kotoba no Niwa is a Japanese flashcard PWA for iPhone and desktop. ChatGPT uses its existing Notion connection to organize lessons. The app reads the Cards data source directly and writes back review progress. It bundles its assets locally and runs without a proxy, an account server, the OpenAI API or analytics.

## Local development

Use Node 24.16.0 (see [.nvmrc](../.nvmrc)) and npm. You can develop and run automated tests without Notion credentials.

```sh
git clone https://github.com/mdw771/kotoba-no-niwa-app.git
cd kotoba-no-niwa-app
npm ci
npm run dev
```

Open [localhost:5173/kotoba-no-niwa/](http://localhost:5173/kotoba-no-niwa/) for development. Use the production preview to test offline behavior.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview
```

The default preview URL is [localhost:4173/kotoba-no-niwa/](http://localhost:4173/kotoba-no-niwa/). Different hosts, ports, browsers and standalone installations can have separate storage. Open the target URL online first and let the app cache its assets. Personal cards also require one full sync.

## Project structure

| Entry point | Responsibility |
| --- | --- |
| [src/main.tsx](../src/main.tsx), [src/features](../src/features) | React views, review and preview, language switching, speech and update prompts |
| [src/useGarden.ts](../src/useGarden.ts) | App state, foreground refresh, data source switching and cross-tab notifications |
| [src/domain](../src/domain) | Types, daily queue, FSRS integration and state validation |
| [src/data/codec.ts](../src/data/codec.ts), [notion.ts](../src/data/notion.ts) | Notion property mapping, pagination, rate limiting and scheduling updates |
| [src/data/store.ts](../src/data/store.ts), [recovery.ts](../src/data/recovery.ts) | IndexedDB migrations, transactions, exports and recovery of pending events |
| [src/sync/sync.ts](../src/sync/sync.ts) | Coordinating writes per data source, verifying results and handling conflicts |
| [vite.config.ts](../vite.config.ts) | Base path, production content security policy, web app manifest and Workbox precaching |

Run `node scripts/art.mjs` to regenerate illustrations and icons. Regular builds use the assets in [public](../public). Speech uses the browser’s `speechSynthesis` with a preference for `ja-JP` at rate 0.9. Voice availability and network requirements depend on the device.

## Data and sync

### Cards and scheduling

Each Notion page represents one recall target. The data source ID and page UUID identify a local card. The semantic Key is for duplicate detection only. See [Notion setup](NOTION_SETUP.en.md) for property types and options. The app writes only these eight properties. Leave them empty when creating cards.

| Properties | Values |
| --- | --- |
| Next Review, Last Reviewed | Due time and rating time in UTC |
| Last Rating, Review Count, Lapses | Latest rating, total ratings and lapses as defined by the scheduler |
| Review Revision, Last Review ID | Increasing revision and UUID of the latest rating |
| SRS State | JSON containing schemaVersion, package version, model settings, operation metadata and the complete scheduler card |

The app uses FSRS-7 from [ts-fsrs 6.0.1](https://github.com/open-spaced-repetition/ts-fsrs) with a 90% target retention rate and fuzzing disabled. Due cards come first in due-date order, followed by new cards in creation order. The daily new card limit defaults to 10. Set it to 0 to stop introducing cards. The separate session limit defaults to 0, meaning unlimited. The app groups days by local calendar and saves review times in UTC. Today and week statistics use rating events stored on this device. Full history stays local.

On load, the app checks dates, counters, versions and operation IDs for consistency. Scheduler upgrades may require a migration. An unknown version blocks rating for that card. Keep SRS State intact while investigating.

Notion may truncate Last Reviewed and Next Review to the minute. After UTC normalization, each value must match its timestamp in SRS State exactly or equal that timestamp with seconds and milliseconds set to zero. Scheduling and write confirmation use the original precise times. Local records and imports still require millisecond equality.

### Reading and writing Notion

The app pins the [Notion API to 2026-12-01](https://developers.notion.com/guides/get-started/upgrade-guide-2026-12-01). Queries pass each requested column via `filter_properties`, follow pagination and check for [incomplete results](https://developers.notion.com/reference/query-a-data-source). Only a complete snapshot replaces local content. Rows with missing required fields, corrupt scheduling data or unsupported versions remain in Library with rating disabled. Open a row for details. Duplicate Keys are flagged for inspection. Library shows all due and new cards in their respective filters. Today applies the daily new card limit.

The `kotoba-no-niwa` IndexedDB database uses version 2. Each rating updates `cards`, appends to `history` and writes the complete scheduling result to `outbox` in one transaction. Demo ratings stay local and skip the outbox.

1. Process events in order for each card. GET the page and check its data source. If both the operation ID and scheduling result already match, acknowledge the event.
2. Otherwise check Review Revision and Last Review ID against the state before the rating. If they match, send one PATCH with all eight resulting properties.
3. If the response is lost or inconclusive, read the page back and compare. Retries reuse the saved operation ID, timestamps and result.
4. If remote progress has changed or the page has disappeared, keep the local operation and block further writes for that card.

A full sync also checks previously blocked cards. If a valid page matches the first pending operation’s ID and complete scheduling result, the app acknowledges that review without rewriting it, preserves local history and resumes checking later events in order. Other conflicts remain blocked.

With a token available, opening the app, returning to the foreground, reconnecting or requesting a manual sync triggers a full fetch. Requests run serially and back off according to [Notion’s rate limits](https://developers.notion.com/reference/request-limits). Pending events stay on the device during outages. A conflict blocks only the affected card. Export first, then compare the local and remote records in Settings. Discard local changes only if the remote record is correct. For a missing page, check permissions first.

**Review on one device at a time.** Same-origin tabs coordinate through Web Locks with a local lease as a fallback. The read and update in Notion are separate operations. Two devices can still overwrite each other’s progress. ChatGPT can update independent content fields during review.

## Export and recovery

**Settings → Export data** downloads a versioned JSON file. On supported devices, use the system share sheet to save it to Files. The export covers every local data source in this browser, including cards, confirmed and local scheduling state, pending events and local history. It excludes credentials. Keep this file private and out of public repositories.

If local storage is lost, reconnect the same data source and complete a full sync to retrieve uploaded cards. To recover unsynced ratings from a trusted export, close other tabs, tap **Forget connection, keep cards**, open **Recover pending reviews**, select the file and verify the card and event counts. Confirmation writes locally only. Check the result before reconnecting to sync.

Recovery accepts only pending events for the same Notion data source from version 1 exports up to 50 MB. It rejects imports if the destination has pending operations, revisions are inconsistent, a conflict exists or the file is corrupt. Keep the original file. Check Last Review ID and Review Revision on the affected pages before making manual repairs. Recovery leaves content, synced history and connection settings alone and skips stale events. Reset demo cards separately in Settings.

## Installation and security

Open your own HTTPS site in Safari on iPhone and tap **Share → Add to Home Screen**. Launch from the Home Screen and sync before testing offline. Confirm app updates after finishing a review session. Browsers can evict stored data, including pending events. Avoid relying on iOS background sync. Export regularly and check for pending reviews before changing devices.

Tokens stay in memory by default. Opting to remember a token stores it in plain text in IndexedDB, where same-origin scripts can read it. Limit permissions and use a trusted origin. Different GitHub Pages projects under the same hostname share an origin, so use a dedicated hostname if other projects are untrusted. Production CSP limits connection targets. The service worker precaches only static resources. Notion availability, free quotas and device storage can change. The project never purchases or upgrades a service automatically.

## Testing and deployment

Stop any preview using port 4173 before running these commands in a macOS or Linux shell.

```sh
npm run build
PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install chromium webkit
npm run test:e2e
PW_WEBKIT=1 npm run test:e2e
npm run probe
```

With Google Chrome installed, you can use `PW_CHANNEL=chrome npm run test:e2e` and `PW_CHANNEL=chrome npm run probe`. End-to-end tests use mock APIs. The separate probe sends invalid placeholder credentials to Notion’s `users/me` endpoint and expects a browser-readable 401. This checks browser access to the response. Real workspace permissions require a separate test.

### Manual checks

- Have ChatGPT edit a test card in an authorized, isolated test database. Sync and check the front, back, Japanese, Chinese and text split across multiple segments. Test pagination beyond 100 rows if available.
- After a full sync, go offline, submit a rating, confirm local persistence and reload. Reconnect and inspect the eight properties in Notion, including timestamp precision and time zone. Another sync should leave the count and revision unchanged.
- Edit an explanation through the connector and sync. Verify that review progress stays intact.
- On a physical iPhone, test Home Screen installation, offline rating after a cold start, reconnection and sync, Japanese speech, file sharing and update prompts. Desktop WebKit and small viewports cover only part of this behavior.

### Publish to your own GitHub Pages site

Follow the [personal deployment guide](DEPLOY.en.md) to fork the source and configure Pages in your copy. The clone command above is for local experiments. To publish changes, clone your fork and commit there.

The [workflow](../.github/workflows/pages.yml) runs manually. In your fork choose **Actions → Deploy to my GitHub Pages → Run workflow**. It refuses to run in the author’s source and demo repositories. It reads the base path from the current repository’s Pages configuration, installs dependencies, runs lint and unit tests, builds the app and publishes only the static files in `dist/`. The run summary links to your site. No Notion credentials are needed. After pushing changes or syncing upstream, run the workflow again to publish the update.

The local default base path is `/kotoba-no-niwa/`. To simulate a different site, use the same path for build and preview, including both slashes. Use `/` at the root of a domain.

```sh
PAGES_BASE=/kotoba-no-niwa-app/ npm run build
PAGES_BASE=/kotoba-no-niwa-app/ npm run preview
```

All views share a single entry point, so no server routing is required. Before changing sites, sync and export on the previous site, then reconnect the same data source at the new URL. See [GitHub Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) and [usage limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).
