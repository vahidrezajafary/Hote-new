<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Guest and staff visual shells share the scoped approved glass tokens and department-kind photo defaults; existing hotel media overrides take precedence, while authorization, carts and finance remain in their original flows.
- Department promotional slideshows reuse current store item photos through a shared visual-only component without prices, descriptions or order interactions; this keeps images synchronized with manager menu edits while leaving commerce in the menu below.
- Production accounts use managed Auth with normalized internal username addresses; profiles and protected roles replace app-config credentials, and every existing server function validates the bearer and active profile before accessing data.
- Financial mutations run through service-only PostgreSQL transactions with department authorization, row locks, immutable price snapshots, idempotent payment IDs and append-only report/audit records; never derive historical amounts from the current menu.
- Uploaded menu photos use CDN asset pointers in the seed catalog; append new catalog items through the existing admin-authorized configuration save to preserve all manager edits.
- Manager-uploaded menu photos use private Storage and server-signed read URLs; menu mutations and uploads pass through the store to signed-session admin-checked server functions, and explicit image overrides/removal take precedence over seed images.
- Custom departments use the parameterized guest department route, while reception keeps quick requests alongside its managed service catalog; this makes all administrator-created offerings reachable by guests.
- All app data goes through `src/lib/store.tsx` -> server functions in `src/lib/api.functions.ts` (signed session token, role checks); the `app_config` and `tickets` tables have no public access and clients poll instead of realtime.
- Hotel identity and media overrides are validated app-config settings saved by main admins; `src/config/brand.ts` supplies installation defaults and the immutable base currency, not per-customer source edits.
- UI strings: EN/AR/FA live in `src/lib/i18n.tsx`, the other 17 site languages in lazy-loaded `src/locales/*.json` (English fallback); data labels use `L3` (required en/ar/fa, optional other languages) with Persian as the admin translation reference.
- Gemini uses the owner's server-encrypted credential in the isolated `hotel_ai_settings` table; never return stored credentials, only constrained short-lived Live tokens, because managers replace keys without exposing them.
- Dedicated server-authorized `hotel_chat_messages` rows own immutable message IDs and translations; ticket snapshots exclude these messages to avoid duplicate writes and polling races.
- Voice calls use participant-authorized durable signaling and browser WebRTC for translated audio; the global provider owns cleanup and the Gemini hook owns microphone and playback, so captions never remount transport.
- Direct Gemini model IDs must come from the authenticated Google model catalog; assistant and speech-translation models remain separate because native Live Translate does not support tools.
- The guest assistant launcher shares a visual-only mascot with its conversation panel; keep audio lifecycle in the existing Gemini hook and never start microphone capture on launcher clicks.
- Assistant conversation languages and country flags are a validated app-config field, saved through the store and an admin-checked server function; interface languages remain independent. Preserve this field in other configuration saves.
- Legacy assistant language selections normalize to the full catalog; never use interface languages or flag selections as a voice-conversation allowlist, because visual settings must not deny multilingual access.
- Belly flag visibility uses a separate hidden-flags list and never disables conversation languages; existing configurations without that list show the entire catalog.
- Render country flags through the shared local SVG CountryFlag component, never emoji or native select options, because Windows renders regional indicators as letters.
- Mascot speech follows scheduled audio playback, approval follows successful saved-order responses, and greeting follows session activation; never infer these events from arbitrary transcript text.
- During active assistant sessions, flag presentation follows locally detected guest input transcription (ambiguous fragments retain the last language); idle sessions rotate flags, and this detection never controls audio or model replies.
- Independent deployment uses a Node-target Docker build with a handwritten same-origin browser Auth client; managed preview keeps generated clients unchanged to preserve hosted authentication.
- Host operations use authenticated, bounded control-service requests on a private network, never a browser-exposed Docker socket or arbitrary command runner, to limit server compromise.

- Caddy management uses a shared Unix socket available only to the proxy and signed control service, not a TCP admin port, to prevent lateral configuration changes.
- The administrator glass design scopes theme tokens to its page container, and every non-overview admin tab renders inside one shared readable surface with calm inner tiles so pages stay consistent.
- Departments carry an optional active flag: switched-off departments are hidden from guest pages, assistant knowledge and support, and the server rejects new orders for them; built-in departments are switched off rather than deleted.
- Administrator appearance controls persist per browser and share a scoped surface-opacity token across glass and ticket panels, without changing hotel data.
- Administrator charts visualize existing store ticket counts with Recharts and never fabricate activity or equate order values with recorded payment revenue.
- Site/menu language selection uses the full catalog, separate from mascot flags; explicit save translates missing content and interface dictionaries in a bounded request, preserving bundled locales and existing translations.
- Printing: Windows agent polls `/api/public/print-agent` with a hashed revocable key; a DB trigger queues jobs per order so every order path prints.

- IR/TR operational language is enforced by installation.staffLanguage for managers and staff, including incoming guest-message translation. Do not expose a staff language picker; guest language allowlists remain independent. Everyday content editors show the installation source language; keep guest translations behind optional controls and preserve stored translations.
- Use supplied local IRANSansX fonts for the application and Windows receipt agent. The agent uses private font loading and 100 DPI measurement for receipt lengths; verify Persian and Turkish 58/80 mm PDF previews without sending physical print jobs.
- Cash handovers select an eligible closed shift once, prefill its counted cash and start the new terminal counter at zero. Validate handovers transactionally. Goods/services reports count fulfilled orders including free and unpaid services, independently of cash collection or refunds; never duplicate quantities for payment instalments.
- Allergen and calorie fields are retired at the user's request. Do not reintroduce them in menu editors, guest item details, seed templates, translation batches or assistant knowledge. Project legacy stored details through menuDetails; retain descriptions, ingredients and preparation time. Guest free-text messages and their faithful translation remain available.
- Turkish demonstration prices are explicit lira values in sample-prices-tr.json; templatePrice converts them to integer kurus. They are sample prices, not currency conversions or market quotes. Keep the SQL menu_sample_prices book synchronized with this file. Country changes atomically archive old prices/rates and apply destination sample prices to recognized items, preserving publication state; unknown custom items require pricing. Same-country saves must preserve manager edits. Editing a sample price clears priceIsSample. Existing Iranian menu prices must not be rewritten by deployment.
- Financial reports use service-only hotel_finance_snapshot for a consistent authorized snapshot, independent of the dashboard ticket cap. Keep payment retries idempotent and CSV refunds numeric and negative; never repeat payment amounts per item.
- Standalone builds transform the resolved generated Supabase client module to re-export standalone-client. Shared Vite alias resolution can bypass resolveId hooks, particularly on Windows. Verify login on a second origin/port before deployment; do not edit generated client.ts.
- The /super-admin setup wizard is for an installation-authorized operator (Persian setup shell) and reuses the existing hotel editors. Save checkpoints in protected installation_setup; do not mix installer access with hotel admin roles. Completion checks stored configuration on the server plus explicit operator attestations, not simulated equipment tests. Changed configuration invalidates old handover checks; guest account turnover must not invalidate setup. Keep visited editors mounted, remount them on a saved country change, and never persist passwords in wizard progress or reports.
- Print connector v2 uses single-use pairing codes, revocable hashed keys, one leased job per poll and durable local acknowledgement journals. Never automatically retry an uncertain print or label spool acceptance as physical output. Keep per-hotel HTTPS control signed, private and bounded; public certificates require actual DNS/routing and must never be simulated as successful.
- Windows printer onboarding uses the bundled UAC-manifest installer built from tools/print-setup. Rebuild public/print-agent/ELY-Print-Setup.exe whenever its engine, connector or embedded fonts change. Never include production credentials, bypass Windows trust checks or report mocked Scheduler tests as a real SYSTEM/boot validation. Pairing transfers only a short-lived code and validated origin; permanent keys stay DPAPI-protected.
- Central Windows printing supports SYSTEM for machine-installed queues and a named Windows account with password logon for shared queues. Passwords travel only over installer stdin into Windows Task Scheduler, never into config files, command-line arguments or the hotel server. Repair reuses the registered account task and must never silently fall back to SYSTEM. Only state/ is writable by the worker; executables, scripts and protected configuration remain read-only. Preserve acknowledgement journals when migrating state. Show worker-reported identity and inventory, not the elevated installer's printers. Layout.cs is part of the native installer build; rebuild the EXE before Vite so Nitro serves matching file size and etag.
