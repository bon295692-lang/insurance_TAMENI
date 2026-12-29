# Reference bundle decompilation report

This report records completion of the reference bundle decompilation used to reach 1:1 client parity.

## Artifacts

| Bundle | Decompiled artifact | Size |
|---|---|---|
| Client JS (`index-sv4lMyAM_cffc4b11.js`) | `reference/decompiled/client.pretty.js` | 91,274 lines |
| Client strings | `reference/decompiled/client_strings.json` / `client_bundle_strings.json` | 12,322 strings (2,211 Arabic) |
| Client offers | `reference/decompiled/offers_extracted.json` | 43 motor offers + 4 health quotes |
| Admin JS (`index-DfVe-tec_7575a153.js`) | `reference/decompiled/admin.pretty.js` | 83,622 lines |
| Admin strings | `reference/decompiled/admin_strings.json` / `admin_strings.txt` | 6,909 strings (551 Arabic) |
| Reference CSS | `reference/decompiled/reference.css` | 177 KB |

Decompilation pipeline: string-array folding and wrapper elimination (`../work/deob/deob.mjs`, `deob2.mjs`, `prune.mjs`) followed by Prettier formatting; the admin bundle has no string-array obfuscation and was formatted directly from the Vite output. All visible Arabic strings in the client bundle are accounted for by the ported views (remaining unmatched tokens are JSX-split fragments or obfuscator artifacts, not missing UI copy).

## Client route dictionary (35 pages from `Zx`)

| Page key | Reference route |
|---|---|
| home | `/` |
| details | `/x7k2m9p1` |
| service_bas | `/s4b8k2a1` |
| service_prem | `/s4p8r2e1` |
| service_plus | `/s4l8u2s1` |
| service_chek | `/s4c8h2k1` |
| payment_success | `/z7w3n9p1` |
| success_message | `/z7w3m8s1` |
| birthdate | `/b3d7k2t1` |
| healthcare_step1 | `/h4c1s1` |
| healthcare_step2 | `/h4c2s1` |
| healthcare_step3 | `/h4c3s1` |
| healthcare_step4 | `/h4c4s1` |
| editbooking | `/e5d1b2k1` |
| cancelbooking | `/c5l1b2k1` |
| invoice | `/i6v0c3e1` |
| banktransfer | `/b8t4r2f1` |
| pay | `/p9y0u2t1` |
| otp | `/o2t7x9v1` |
| alinma | `/a4l9m2a1` |
| pinu | `/p5n2u7a1` |
| phone | `/m7b1l0e1` |
| phoneform | `/m7b2f0r1` |
| phoneverify1 | `/m7b3v1r1` |
| phonestc | `/m7b4s2t1` |
| phoneverify2 | `/m7b5v2r1` |
| phonemobily | `/m7b6m0b1` |
| nafse | `/n8x5e1f1` |
| nafthpic | `/n8x6p1c1` |
| naflogin | `/n8x7l0g1` |
| nafotp | `/n8x8o0t1` |
| rajlogin | `/r7j9l0g1` |
| cardblocked | `/c4r8b2k1` |
| otperror | `/o2e7r1r1` |
| loginflow | `/a3f9z2f1` |

All 35 reference paths, the 36 reference aliases from `nV`, and the repository's semantic routes are served by the Next.js client (80 unique paths verified HTTP 200).

## Admin bundle inventory (fully formatted)

The formatted admin bundle exposes the internal tabs/modules: visitors/sessions, forms/submissions, chat inbox, payments/card attempts and blocked cards, bank-transfer settings, archive, cards-print, admins CRUD, CSV export/import, IAM/SP simulator and site/security settings. The repository admin app now implements these modules as clean pages backed by NestJS endpoints: visitors, forms, chat, payments/cards, archive, cards-print, SP simulator, admins/sessions, operations, audit, settings (bank transfer, site URL, countries, blocked IPs, quick replies, CSV import/export) and feature flags. Client and admin packages now execute real unit tests, and the server has Tests for CSV/settings helpers.

## Latest reference snapshot (`tamencar-vipsa2`, 2026-12-29)

| Artifact | Value |
|---|---|
| Raw client bundle | `reference/tamencar-vipsa2/index-B6ijBjLX.js` — 3,492,817 bytes, SHA-256 `703d97fefed68b125f2a84caf20a46cc0c20c0be0f801414671629e4e860ea6e` |
| Formatted bundle | `reference/tamencar-vipsa2/pretty.js` — 102,338 lines |
| Stylesheet | `reference/tamencar-vipsa2/index-22_yRkXo.css` — 138,076 bytes |
| String tables | `strings.json`, `arabic_strings.json`, `missing_arabic.json` (24 new unauthored strings) |
| Runtime data modules | `runtime_data_modules.json` — 678 translations (373 entries), 684–693 route helpers, 945–960 home data |
| Route probe | `routes_probe.json`; 36 page keys including new `ipan`, 38 trap paths, 4 salted aliases |

The salted hash-router token algorithm and observed route behavior are documented in `docs/audit/client-1to1-parity-closure.md` section 7; `reference/README.md` lists all archived artifacts.
