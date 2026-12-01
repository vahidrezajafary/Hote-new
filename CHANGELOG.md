# 2026.12.01.1

- Installer-only backup download/upload and same-installation restore panel, private Unix-socket worker, signed ZIP validation, isolated database restore checks and pre-restore safety snapshot.
- Restore retains rollback data and requires printer re-pairing to prevent old print jobs replaying.

## 2026.11.30.5

- Use the selected language in both assistant opening prompts for all 99 supported languages.
- Correct 44 Urdu dictionary entries containing mixed scripts and two untranslated category labels; preserve later edited translations.
- Audit production Urdu menu coverage and guest flow; original dish names still need linguistic review.

## 2026.11.30.4

- Replace native number spinners with consistent touch-friendly minus/value/plus controls.
- Preserve native form validation, typed entry, limits, disabled states and decimal steps.

## 2026.11.30.3

- Searchable guest nationality and passport/ID details in reservations.
- Nationality sets initial account language; browser preferences are isolated by guest account.
- Additive migration preserves existing stays and billing.

## 2026.11.30.2

- Browser tab icon follows the configured hotel logo, including logo replacement and route changes.
- Removed inherited favicon.ico. Before settings load, use an independent E icon; without a logo, use the hotel initial.

## 2026.11.30.1

- Guest menu categories use a horizontally scrollable photo rail with selected states and keyboard access.
- Delivery location options have explicit readable text/background colors in native dropdowns. All five locations remain selectable.

## 2026.11.29.2

- Completed stay charges use actual recorded check-in/out dates in the hotel time zone, including early and late departure. Same-day stays have zero overnight nights.
- Show balance due and refund due separately, including a settlement preview before checkout. A displayed refund is not a money transfer.
- Preserve booked dates and payment audit history; no database migration required. Existing completed stays recalculate from their recorded timestamps.

# 2026.11.29.1

- Manager overview counts occupied rooms and checked-in people, independent of login accounts.
- Active stays exclude checked-out/cancelled/no-show records by default. History remains accessible.
- Stay billing records nightly rate and cumulative paid amount in the hotel currency. Booked nights determine the total; overpayment is shown as guest credit. Early checkout does not silently change the contracted dates or price.
- Payment adjustments are audited, version checked and idempotent. Existing stays have an unset rate until an operator supplies it.
- Independent Vite/TanStack/Nitro build; removed hosted editor telemetry, preview auth broker and vendor build dependency.
- Restored previous visual design; the canceled frontend redesign is not a new feature of this release.

## Release control

Every release records its Git commit, image tag and migration checksums. Database backups are taken before migration. The previous image is retained. Application rollback preserves additive billing columns and payment history.

The initial Git snapshot is a recovered working-source snapshot, not a claim that its contents exactly match the previous production image. The production baseline is `ely/app:2026.11.27.6`.
