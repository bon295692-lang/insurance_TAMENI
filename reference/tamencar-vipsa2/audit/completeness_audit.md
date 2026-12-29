# Automated Completeness Audit

Overall status: **pass_with_documented_unavailable_legacy_path**
Failed checks: ['used_reference_assets_original_completion']

| Check | Result | Key details |
|---|---|---|
| original_assets_integrity | PASS | `{"expected": 110, "verified": 110, "failures": []}` |
| reconstructed_fallback_provenance | PASS | `{"fallback_asset_paths": 12, "plus_vite_fallback": 1, "failures": [], "note": "Reference host returns HTTP 200 text/html SPA fallback for these paths; local reconstructed compatibility files are clearly separated and flagged, not counted as original binaries."}` |
| root_original_files_integrity | PASS | `{"root_files": ["/favicon.svg", "/robots.txt"], "failures": []}` |
| central_inventory_covers_all_probed_legacy_paths | PASS | `{"probed_asset_paths": 122, "inventory_asset_rows": 122, "missing_from_inventory": [], "extra_in_inventory": []}` |
| all_reference_asset_references_catalogued | PASS | `{"dom_files_scanned": 198, "network_capture_asset_urls": 65, "unknown_uncatalogued_asset_paths": {}}` |
| fonts_archive_integrity | PASS | `{"font_face_records": 75, "unique_font_files": 40, "font_css_files": 4, "failures": [], "css_hashes_match": true}` |
| inline_assets_integrity | PASS | `{"unique_inline_svgs": 61, "inline_svg_occurrences": 1950, "unique_data_uris": 8, "data_uri_occurrences": 19, "ignored_partial_fragments": 1, "failures": []}` |
| duplicates_documented_not_deleted | PASS | `{"duplicate_groups": 23, "original_asset_duplicate_groups": 8, "note": "Exact SHA-256 groups only; every referenced path remains present."}` |
| route_resource_coverage | PASS | `{"routes": 36, "rendered_routes": 30, "reference_guard_empty_routes": ["payment_success", "healthcare_step3", "healthcare_step4", "editbooking", "cancelbooking", "banktransfer"], "routes_with_missing_original_assets": ["alinma"]}` |
| local_mirror_and_source_refs_consistent | PASS | `{"local_public_asset_files": 122, "originals_matching": 110, "fallback_matching": 12, "mirror_failures": [], "unresolved_local_source_asset_refs": []}` |
| external_resources_inventory | PASS | `{"captured_live_external_responses": 15, "with_archived_bodies": 14, "failed_without_body": 1, "downloaded_referenced_external_resources": 7, "referenced_domains": 9, "failures": []}` |
| archive_json_valid | PASS | `{"json_files": 67, "invalid": []}` |
| program_files_integrity | PASS | `{"program_rows": 4, "files": ["index.html", "index-B6ijBjLX.js", "index-22_yRkXo.css", "pretty.js"], "failures": []}` |
| used_reference_assets_original_completion | FAIL/DOCUMENTED | `{"observed_reference_assets": 84, "originals_available": 83, "missing_originals_with_documented_html_fallback": ["/assets/bks/mada.png"], "observed_original_completion_percent": 98.81, "all_122_legacy_paths_original_completion_percent": 90.16, "local_reconstruction_coverage_of_observed_paths": "100% (fallback file exists for missing original, flagged as reconstructed)", "note": "A literal 100% original-binary claim is impossible: reference itself returns HTML for /assets/bks/mada.png and 11 othe` |
| no_html_placeholders_under_archive_assets | PASS | `{"files_scanned": 110, "html_placeholders": []}` |
