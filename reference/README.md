# Reference decompiled artifacts

Complete decompiled reference bundles used for the 1:1 client parity port.

- `decompiled/client.pretty.js` — formatted and string-folded client bundle (`index-sv4lMyAM_cffc4b11.js`, 91,274 lines).
- `decompiled/client_strings.json` / `client_bundle_strings.json` — full client string tables (12,322 literals; 2,211 Arabic strings).
- `decompiled/offers_extracted.json` — extracted motor/health offers (19 third-party + 19 comprehensive + 5 plus + 4 health quotes).
- `decompiled/admin.pretty.js` — formatted admin bundle (`index-DfVe-tec_7575a153.js`, 83,622 lines).
- `decompiled/admin_strings.json` / `admin_strings.txt` — admin string table (6,909 literals; 551 Arabic strings).
- `decompiled/reference.css` — reference stylesheet (`index-BnZPYbDX_2b686673.css`).

Decompilation pipeline scripts are preserved in `../work/deob/`. The 35 reference route keys and all 36 aliases from the bundle are implemented in `apps/client/src/lib/routes.ts`; see `docs/audit/reference-decompilation.md` for the route table and parity details.

## Latest snapshot (`tamencar-vipsa2`, 2026-12-29)

`reference/tamencar-vipsa2/` contains the second reference snapshot used for the salted hash router / new home / initial details form / IPAN page pass:

- `index-B6ijBjLX.js` (raw bundle, 3,492,817 bytes, SHA-256 `703d97fefed68b125f2a84caf20a46cc0c20c0be0f801414671629e4e860ea6e`)
- `pretty.js` (102,338 formatted lines), `index-22_yRkXo.css` (138,076 bytes)
- `strings.json`, `arabic_strings.json`, `missing_arabic.json`
- `runtime_data_modules.json` (modules 678, 684–693, 945–960), `routes_probe.json`, `asset_list.txt`, `manifest.json`

See the timestamped section in `docs/audit/client-1to1-parity-closure.md` for the exact hash-token algorithm, 36-route table, trap paths and UI parity notes.
