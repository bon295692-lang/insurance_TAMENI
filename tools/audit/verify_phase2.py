#!/usr/bin/env python3
"""Phase 2 audit validator: evidence invariants, gap register, docs and scope."""

from __future__ import annotations

import hashlib
import json
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "docs/audit/full-system-reverse-engineering"
EV = DOCS / "evidence/phase-2"
OUT = EV / "phase2-validation.json"
BASELINE = "8a15c9e"


def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def git(*args: str) -> str:
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=True).stdout


def main() -> int:
    checks: list[dict] = []
    errors: list[str] = []

    def check(name: str, condition: bool, detail: object = "") -> None:
        passed = bool(condition)
        checks.append({"name": name, "passed": passed, "detail": str(detail)[:500]})
        if not passed:
            errors.append(f"{name}: {detail}")

    def load(name: str) -> dict:
        return json.loads((EV / name).read_text(encoding="utf-8"))

    required_evidence = [
        "codebase-inventory.json",
        "api-contracts-audit.json",
        "ui-design-accessibility-audit.json",
        "security-privacy-audit.json",
        "performance-bundle-audit.json",
        "testing-quality-audit.json",
        "gap-register.json",
        "build-output.log",
        "test-output.log",
    ]
    for name in required_evidence:
        p = EV / name
        check(f"evidence_exists:{name}", p.is_file() and p.stat().st_size > 0, p)

    if errors:
        OUT.write_text(json.dumps({"phase": "Phase 2 validation", "overall_status": "FAIL", "checks_total": len(checks), "checks_passed": sum(c["passed"] for c in checks), "checks_failed": len(errors), "errors": errors, "checks": checks}, indent=2) + "\n")
        print(json.dumps({"overall_status": "FAIL", "errors": errors}, indent=2))
        return 1

    inv = load("codebase-inventory.json")
    api = load("api-contracts-audit.json")
    ui = load("ui-design-accessibility-audit.json")
    sec = load("security-privacy-audit.json")
    perf = load("performance-bundle-audit.json")
    tq = load("testing-quality-audit.json")
    reg = load("gap-register.json")

    # --- Inventory / baseline ---
    check("baseline_commit", inv["baseline"]["application_baseline_commit"] == BASELINE, inv["baseline"])
    check("audit_only_flag", inv.get("audit_only") is True and reg.get("audit_only") is True)
    check("inventory_client", inv["client"]["src_files"] == 78 and inv["client"]["tsx_files"] == 55 and inv["client"]["view_tsx_files"] == 32 and inv["client"]["route_map_entries"] == 42)
    check("inventory_admin", inv["admin"]["src_files"] == 33 and inv["admin"]["page_components"] == 17 and inv["admin"]["route_declaration_count"] == 20)
    check("inventory_server", inv["server"]["src_files"] == 29 and len(inv["server"]["controllers"]) == 5 and len(inv["server"]["modules"]) == 7)
    check("inventory_contracts", inv["contracts"]["src_files"] == 10 and len(inv["contracts"]["schemas"]) == 37)
    check("inventory_tests", len(inv["tests"]["files"]) == 18 and inv["tests"]["total_cases"] == 111 and inv["tests"]["by_surface"] == {"client": 80, "admin": 15, "server": 9, "contracts": 7}, inv["tests"]["by_surface"])
    check("inventory_docs_openapi", len(inv["documentation"]["openapi_paths"]) == 3)

    # --- API / contracts ---
    check("api_endpoint_counts", api["server"]["endpoint_count"] == 33 and api["server"]["admin_endpoint_count"] == 28, (api["server"]["endpoint_count"], api["server"]["admin_endpoint_count"]))
    unvalidated = {e["path"] for e in api["server"]["endpoints_without_zod_body_validation"]}
    expected_unvalidated = {
        "/api/v1/admin/visitors/:id",
        "/api/v1/admin/chat/threads/:id/messages",
        "/api/v1/admin/chat/threads/:id",
        "/api/v1/admin/settings/:key",
        "/api/v1/admin/admins",
        "/api/v1/admin/change-password",
        "/api/v1/admin/import",
    }
    check("api_unvalidated_endpoints", unvalidated == expected_unvalidated and len(api["validated_mutations"]["admin_plain_body_endpoints"]) == 7, sorted(unvalidated))
    check("api_openapi_coverage", api["openapi"]["declared_path_count"] == 3 and api["openapi"]["server_endpoint_count"] == 33 and abs(api["openapi"]["coverage_ratio"] - 3 / 33) < 1e-3)
    check("api_schema_counts", api["contracts"]["shared_schema_count"] == 37 and api["client_surface"]["local_contract_schema_count"] == 38)
    check("api_shared_imports", len(api["contracts"]["shared_contracts_imported_in_client_src"]) == 0 and len(api["contracts"]["shared_contracts_imported_in_admin_src"]) == 1)
    calls = api["admin_client"]["api_fetch_calls"]
    writes = [c for c in calls if c["method"] != "GET"]
    check("api_admin_client_calls", len(calls) == 42 and api["admin_client"]["api_fetch_call_count"] == 42 and len(writes) == 17, (len(calls), len(writes)))
    check("api_admin_writes_csrf", all(c["mentions_csrf_token_in_call_block"] for c in writes), [c for c in writes if not c["mentions_csrf_token_in_call_block"]])
    auth_missing = {e["path"] for e in api["server"]["admin_endpoints_without_auth_guard"]}
    perm_missing = {e["path"] for e in api["server"]["admin_endpoints_without_permission"]}
    check("api_admin_guards", auth_missing == {"/api/v1/admin/auth/login"} and perm_missing == {"/api/v1/admin/auth/login", "/api/v1/admin/auth/logout", "/api/v1/admin/me"}, (auth_missing, perm_missing))
    check("api_next_handlers", api["client_surface"]["next_route_handler_count"] == 7 and len(api["client_surface"]["next_route_handlers"]) == 7)
    behaviors = api["client_surface"]["local_route_behaviors"]
    check("api_local_sandbox_behaviors", len(behaviors["cookie_header_flags"]) == 2 and len(behaviors["predictable_csrf"]) >= 1 and len(behaviors["captcha_hint_and_code"]) == 4 and len(behaviors["mock_iam_actions"]) == 25 and len(behaviors["vehicle_sandbox"]) >= 4 and len(behaviors["demo_env_flags"]) == 7)
    check("api_error_envelope_evidence", len(api["error_envelopes"]["server_filter"]) == 6 and len(api["error_envelopes"]["admin_parser"]) == 5 and len(api["error_envelopes"]["client_reference_parser"]) == 14)
    check("api_login_password_policy_gap", len(api["validated_mutations"]["login_schema_password_min"]) == 2)

    # --- UI / design / accessibility / typography / RTL ---
    css = {c["path"]: c for c in ui["design_system"]["css_files"]}
    client_css = css["apps/client/src/app/globals.css"]
    ref_css = css["apps/admin/src/reference.css"]
    theme_css = css["apps/admin/src/admin-theme.css"]
    check("ui_client_css_metrics", client_css["bytes"] == 235143 and client_css["lines"] == 10748 and client_css["important_count"] == 93 and client_css["media_query_blocks"] == 68 and client_css["unique_media_queries"] == 19, client_css.get("bytes"))
    check("ui_client_css_directional", client_css["physical_left_right_properties"] == 108 and client_css["logical_direction_properties"] == 9)
    check("ui_admin_css_metrics", ref_css["bytes"] == 177035 and ref_css["media_query_blocks"] == 47 and ref_css["unique_media_queries"] == 17 and ref_css["important_count"] == 128 and theme_css["bytes"] == 28931 and theme_css["lines"] == 568 and theme_css["important_count"] == 36 and theme_css["media_query_blocks"] == 19 and css["apps/admin/src/styles.css"]["bytes"] == 1393)
    check("ui_reference_hash_mismatch", ui["design_system"]["admin_reference_css_sha256"] != ui["design_system"]["phase1_reference_bundle_css_sha256"] and ui["design_system"]["admin_reference_css_matches_tamencar_vipsa2_bundle"] is False)
    check("ui_design_tokens_provenance", any("hellopeloha" in x["text"] for x in ui["design_system"]["admin_design_tokens_source_and_typography"]))
    check("ui_fonts_loaded", ui["typography"]["loaded_font_families"] == {"client": ["Readex Pro", "Cairo"], "admin": ["Readex Pro"]} and len(ui["typography"]["mismatch_summary"]) == 2)
    check("ui_fonts_external", "external Google Fonts" in ui["typography"]["client_font_load_method"] and "external Google Fonts" in ui["typography"]["admin_font_load_method"])
    rr = ui["responsive_rtl"]
    check("ui_responsive_metrics", rr["client_media_blocks"] == 68 and rr["client_unique_media"] == 19 and rr["admin_reference_media_blocks"] == 47 and rr["admin_theme_media_blocks"] == 19 and rr["client_physical_directional_properties"] == 108 and rr["client_logical_directional_properties"] == 9 and rr["admin_reference_physical_directional_properties"] == 107 and rr["admin_reference_logical_directional_properties"] == 13)
    check("ui_rtl_hardcoded", len(rr["client_hardcoded_rtl_files"]) == 20 and len(rr["admin_hardcoded_rtl"]) == 7 and rr["admin_no_language_switch"] is True and "Not Verified" in rr["runtime_viewport_checks"])
    check("ui_access_client", ui["accessibility"]["client"]["img_tags"] == 65 and ui["accessibility"]["client"]["img_tags_missing_alt"] == 0 and ui["accessibility"]["client"]["button_tags"] == 189 and ui["accessibility"]["client"]["button_tags_without_type"] == 0)
    check("ui_access_client_controls", ui["accessibility"]["client"]["inputs_select_textareas"] == 69 and ui["accessibility"]["client"]["labels"] == 58 and ui["accessibility"]["client"]["clickable_div_count"] == 20 and ui["accessibility"]["client"]["hardcoded_dir_rtl_mentions"] == 56 and ui["accessibility"]["client"]["tabindex_mentions"] == 0 and ui["accessibility"]["client"]["keyboard_handler_mentions"] == 2)
    check("ui_access_admin", ui["accessibility"]["admin"]["img_tags"] == 8 and ui["accessibility"]["admin"]["button_tags"] == 89 and ui["accessibility"]["admin"]["button_tags_without_type"] == 7 and ui["accessibility"]["admin"]["clickable_div_count"] == 6 and ui["accessibility"]["admin"]["tabindex_mentions"] == 0 and ui["accessibility"]["admin"]["keyboard_handler_mentions"] == 1 and ui["accessibility"]["admin"]["hardcoded_dir_rtl_mentions"] == 7)
    check("ui_viewport_zoom_disabled", len(ui["accessibility"]["client"]["viewport_zoom_disable_mentions"]) == 2)
    i18n = ui["i18n"]
    check("ui_i18n_metrics", i18n["dictionary_keys"] == 379 and i18n["dictionary_unique_keys"] == 379 and i18n["t_call_count"] == 54 and i18n["client_tsx_files"] == 55 and i18n["files_using_t"] == 3 and i18n["arabic_string_literal_occurrences_rough"] == 671)
    unresolved = ui["design_components"]["admin_build_unresolved_css_assets"]
    check("ui_admin_missing_assets", len(unresolved) == 2 and all(x["exists_in_admin_public"] is False and x["warning_in_build_output"] for x in unresolved))

    # --- Security / privacy / dependencies ---
    dep = sec["dependency_security"]
    check("sec_dependency_advisories", dep["advisory_count"] == 73 and dep["severity_counts"] == {"moderate": 37, "critical": 8, "high": 24, "low": 4} and sum(dep["severity_counts"].values()) == 73)
    check("sec_dependency_roots", dep["affected_roots"] == {"apps__client>next": 45, "apps__server>vitest": 16, "apps__admin>react-router-dom": 4, "apps__server>@nestjs/cli": 4, "apps__server>prisma": 2, "packages__contracts>tsup": 1, "apps__client>zod": 1})
    check("sec_dependency_not_remediated", "Not Verified" in dep["status"] and "Not applied" in dep["remediation_status"] and "evidence/phase-1/dependency-security-audit.json" in dep["source_evidence"])
    raw = sec["raw_form_submission_pipeline"]
    storage = raw["server_storage"]
    check("sec_raw_form_storage_evidence", any("formData: input.formData" in x.get("text", "") for x in storage["forms_service"]) and len(storage["prisma_model"]) >= 1 and len(storage["migration_0003"]) >= 1)
    check("sec_raw_form_contract_evidence", any("z.record(z.unknown())" in x.get("text", "") for x in storage["contract_comment"]))
    integration = ROOT / "apps/server/test/forms-intake.integration.test.ts"
    itext = integration.read_text(encoding="utf-8")
    check("sec_integration_test_codifies_raw", len(storage["integration_test_asserts_raw_storage"]) >= 5 and "cardNumber" in itext and "otpCode" in itext and "redactedFields" in itext)
    check("sec_raw_form_admin_paths", len(storage["admin_list_forms_returns_raw"]) >= 1 and len(storage["admin_export_includes_raw"]) >= 1 and len(storage["admin_display_component"]) >= 1)
    check("sec_raw_form_client_paths", len(raw["client_capture"]["payment_payload"]) >= 1 and len(raw["client_capture"]["iam_capture"]) >= 1 and len(raw["client_capture"]["bank_transfer_receipt"]) >= 1 and len(raw["client_capture"]["local_storage_inventory"]) >= 8)
    auth = sec["admin_auth_rbac"]
    check("sec_rbac_evidence", len(auth["permissions"]) >= 5 and len(auth["export_handler"]) >= 1 and len(auth["export_service"]) >= 1 and len(auth["forms_endpoint"]) >= 1)
    check("sec_mock_auth_evidence", len(sec["mock_auth_and_sandbox_routes"]["route_files"]) == 7 and len(sec["mock_auth_and_sandbox_routes"]["handler_evidence"]["captcha"]) >= 4 and len(sec["mock_auth_and_sandbox_routes"]["handler_evidence"]["iam_mock"]) >= 1)
    check("sec_env_hardening_evidence", len(sec["environment_and_server_hardening"]["env_defaults_and_guard"]) >= 10 and len(sec["environment_and_server_hardening"]["helmet_disabled_csp"]) >= 1 and len(sec["environment_and_server_hardening"]["csrf_secret_usage"]) == 1)
    check("sec_privacy_lifecycle_evidence", sec["privacy_and_data_lifecycle"]["csv_export_injection"]["formula_guard_present"] is False and len(sec["privacy_and_data_lifecycle"]["fk_delete_restrict"]) == 6)
    check("sec_positive_controls", len(sec["positive_controls_observed"]) == 7 and len(sec["not_verified"]) >= 4)
    check("sec_claims_contradicted", len(sec["policy_claims_contradicted"]["architecture_md"]) >= 5)

    # --- Performance / build ---
    build_log = EV / "build-output.log"
    test_log = EV / "test-output.log"
    check("perf_build_exit_zero", perf["build"]["exit_code"] == 0 and perf["build"]["output_log"] == "evidence/phase-2/build-output.log")
    check("perf_build_log_hash", perf["build"]["output_log_sha256"] == sha(build_log) and perf["build"]["output_log_sha256"] == sha(build_log))
    check("perf_route_sizes", perf["client"]["route_first_load_js_count"] == 20 and perf["client"]["shared_first_load_js"] == "100kB")
    main_routes = {"/", "/[...slug]", "/account", "/checkout", "/insurance/health", "/insurance/motor", "/legal/privacy", "/payment/return", "/quote/health", "/quote/motor", "/support"}
    first = {r["route"]: r["first_load_js"] for r in perf["client"]["route_first_load_js"]}
    check("perf_route_237k", all(first.get(r) == "237kB" for r in main_routes), {r: first.get(r) for r in main_routes})
    built_css = perf["client"]["built_css_assets"][0]
    check("perf_client_css", built_css["bytes"] == 163370 and built_css["gzip_bytes"] == 33006 and perf["client"]["source_css"]["bytes"] == 235143 and perf["client"]["source_css"]["lines"] == 10748)
    check("perf_client_eager_views", len(perf["client"]["source_context"]["page_renderer_static_import_lines"]) == 29 and perf["client"]["source_context"]["next_image_imports"] == [] and perf["client"]["source_context"]["img_tags"] == 65)
    admin_assets = {Path(x["path"]).suffix: x for x in perf["admin"]["dist_assets"]}
    check("perf_admin_bundle", admin_assets[".js"]["bytes"] == 363188 and admin_assets[".js"]["gzip_bytes"] == 104956 and admin_assets[".css"]["bytes"] == 211407 and admin_assets[".css"]["gzip_bytes"] == 39198)
    check("perf_admin_eager_pages", perf["admin"]["page_component_count"] == 17 and len(perf["admin"]["all_pages_eager_imported"]) == 17 and len(perf["admin"]["performance_notes"]) == 2)
    check("perf_build_warnings", perf["build"]["unresolved_asset_reference_count"] == 2 and len(perf["build"]["warnings"]) == 2 and "missing public assets" in perf["build"]["warnings"][0])
    check("perf_not_verified_declared", len(perf["not_verified"]) == 2 and all("not" in x.lower() or "measured" in x.lower() for x in perf["not_verified"]))

    # --- Tests / tooling ---
    run = tq["test_run"]
    check("test_run_results", run["exit_code"] == 0 and run["client_passed"] == 80 and run["admin_passed"] == 15 and run["server_passed"] == 9 and run["contracts_passed"] == 7 and run["client_passed"] + run["admin_passed"] + run["server_passed"] + run["contracts_passed"] == 111)
    check("test_log_hash", run["log_sha256"] == sha(test_log) and run["output_log"] == "evidence/phase-2/test-output.log")
    ttext = test_log.read_text(encoding="utf-8")
    check("test_log_markers", "pass 80" in ttext and "pass 15" in ttext and "7 passed" in ttext and "9 passed" in ttext)
    check("test_declared_coverage", len(tq["test_suites"]) == 18 and tq["test_case_count_declared"] == 111 and len([s for s in tq["test_suites"] if s["kind"] == "integration-like"]) == 1)
    check("test_gaps_evidence", tq["coverage"]["coverage_threshold_configured"] is False and tq["coverage"]["coverage_report_present"] is False and tq["coverage"]["component_tests_present"] is False and tq["coverage"]["e2e_browser_tests_in_package_scripts"] is False)
    check("tooling_gaps_evidence", tq["tooling"]["lint_commands_are_tsc_only"] is True and tq["tooling"]["eslint_config_present"] is False and tq["tooling"]["prettier_config_present"] is False and tq["tooling"]["coverage_of_hygiene"]["any_mentions"] == 8 and tq["tooling"]["coverage_of_hygiene"]["todo_fixme_mentions"] == 0)
    check("maintainability_placeholders", len(tq["maintainability_metrics"]["placeholder_packages"]) == 2 and tq["maintainability_metrics"]["no_error_boundaries"] is True)
    check("testing_workflow_evidence", len(tq["tooling"]["ci_steps"]) == 7 and tq["maintainability_metrics"]["documentation_drift"]["status_claims_no_sensitive_data_leaves_browser_contradicted"] is True)

    # --- Gap register ---
    required_areas = [
        "Application Architecture",
        "Separation of Concerns",
        "UI & Design System",
        "Responsive Design + RTL/LTR",
        "Typography + Font Loading",
        "Accessibility",
        "Dependency Management",
        "Performance & Bundle Optimization",
        "API & Shared Contracts",
        "Authentication & Authorization",
        "RBAC & Session Management",
        "Security & Privacy",
        "Code Quality & Testing",
        "Maintainability & Scalability",
    ]
    gaps = reg["gaps"]
    ids = [g["id"] for g in gaps]
    by_id = {g["id"]: g for g in gaps}
    check("gap_count_and_ids", len(gaps) == 42 and ids == [f"GAP-{i:03d}" for i in range(1, 43)], ids)
    check("gap_severity_counts", reg["summary"]["severity"] == {"Critical": 4, "High": 20, "Medium": 16, "Low": 2} and sum(reg["summary"]["severity"].values()) == 42)
    check("gap_classification_counts", reg["summary"]["classification"] == {"Confirmed": 38, "Inferred": 1, "Unknown": 1, "Not Verified": 2})
    check("gap_areas_complete", list(reg["summary"]["areas"].keys()) == required_areas and all(reg["summary"]["areas"][a] for a in required_areas))
    check("gap_area_coverage", {g["area"] for g in gaps} == set(required_areas))
    required_fields = ["id", "area", "title", "severity", "classification", "description", "evidence", "affected_paths", "impact", "root_cause", "proposed_solution", "acceptance_criteria", "required_tests", "dependencies"]
    missing_fields = []
    for g in gaps:
        for f in required_fields:
            v = g.get(f)
            if f == "dependencies":
                if not isinstance(v, list):
                    missing_fields.append((g.get("id"), f))
            elif v is None or (isinstance(v, (str, list)) and len(v) == 0):
                missing_fields.append((g.get("id"), f))
        if g["severity"] not in ("Critical", "High", "Medium", "Low"):
            missing_fields.append((g["id"], "severity-value"))
        if g["classification"] not in ("Confirmed", "Inferred", "Unknown", "Not Verified"):
            missing_fields.append((g["id"], "classification-value"))
        if not isinstance(g["evidence"], list) or not isinstance(g["affected_paths"], list) or not isinstance(g["acceptance_criteria"], list) or not isinstance(g["required_tests"], list):
            missing_fields.append((g["id"], "type"))
    check("gap_required_fields", not missing_fields, missing_fields[:10])
    check("gap_critical_ids", sorted(g["id"] for g in gaps if g["severity"] == "Critical") == ["GAP-023", "GAP-025", "GAP-029", "GAP-030"])
    check("gap_inferred_id", [g["id"] for g in gaps if g["classification"] == "Inferred"] == ["GAP-002"])
    check("gap_unknown_id", [g["id"] for g in gaps if g["classification"] == "Unknown"] == ["GAP-042"])
    check("gap_not_verified_ids", sorted(g["id"] for g in gaps if g["classification"] == "Not Verified") == ["GAP-011", "GAP-016"])
    bad_deps = [(g["id"], d) for g in gaps for d in g["dependencies"] if d not in by_id or d == g["id"]]
    check("gap_dependency_validity", not bad_deps, bad_deps)
    state: dict[str, int] = {}

    def dfs(n: str) -> None:
        if state.get(n) == 1:
            raise ValueError(f"cycle:{n}")
        if state.get(n) == 2:
            return
        state[n] = 1
        for d in by_id[n]["dependencies"]:
            dfs(d)
        state[n] = 2

    cycle_error = ""
    try:
        for n in by_id:
            dfs(n)
    except ValueError as exc:
        cycle_error = str(exc)
    check("gap_dependencies_acyclic", not cycle_error, cycle_error)
    check("gap_unknown_explicit", "Unknown" in by_id["GAP-042"]["classification"] and "production" in by_id["GAP-042"]["description"].lower())
    check("gap_p0_raw_and_storage", "PAN/CVV/OTP/PIN/password/face" in by_id["GAP-029"]["title"] + by_id["GAP-029"]["description"] and "localStorage" in by_id["GAP-030"]["description"])
    check("gap_rbac_export", "export" in by_id["GAP-025"]["description"].lower() and "settings:read" in by_id["GAP-025"]["description"])

    # --- Documentation ---
    report_path = DOCS / "phase2-engineering-gap-analysis.md"
    plan_path = DOCS / "phase3-execution-plan.md"
    register_md_path = DOCS / "gap-register.md"
    final_path = DOCS / "final-audit-report.md"
    test_md_path = DOCS / "test-evidence.md"
    report = report_path.read_text(encoding="utf-8") if report_path.exists() else ""
    plan = plan_path.read_text(encoding="utf-8") if plan_path.exists() else ""
    register_md = register_md_path.read_text(encoding="utf-8") if register_md_path.exists() else ""
    final_md = final_path.read_text(encoding="utf-8")
    test_md = test_md_path.read_text(encoding="utf-8")

    check("docs_report_sections", all(s in report for s in ["# Phase 2 Engineering Gap Analysis", "## 1. Executive summary", "## 2. Scope, constraints and methodology", "## 3. Baseline, build and test evidence", "## 4. Architecture", "## 5. Findings by area", "## 6. Cross-cutting themes", "## 7. Evidence confidence", "## 8. Phase 3"]) )
    check("docs_report_areas", all(f"### 5.{i}" in report for i in range(1, 15)) and all(a in report for a in required_areas))
    check("docs_report_counts", "42 structured gaps" in report and "4 Critical, 20 High, 16 Medium, 2 Low" in report and "38 Confirmed, 1 Inferred, 1 Unknown, 2 Not Verified" in report)
    check("docs_report_criticals", all(gid in report for gid in ["GAP-023", "GAP-025", "GAP-029", "GAP-030", "GAP-042"]) and "Not Verified" in report and "Inferred" in report and "Unknown" in report)
    check("docs_report_references", all(s in report for s in ["gap-register.md", "phase3-execution-plan.md", "evidence/phase-2/gap-register.json", "build-output.log", "test-output.log"]))
    check("docs_plan_status_and_wp", "Proposed only" in plan and "no Phase 3 work has been executed" in plan and all(f"WP{i}" in plan for i in range(8)))
    check("docs_plan_gap_traceability", all(f"GAP-{i:03d}" in plan for i in range(1, 43)))
    check("docs_plan_decisions_dependencies", all(f"D{i}" in plan for i in range(1, 7)) and "dependencies" in plan.lower() and "required tests" in plan.lower() and "acceptance" in plan.lower())
    gap_headings = [ln for ln in register_md.splitlines() if ln.startswith("## GAP-")]
    check("gap_markdown_complete", len(gap_headings) == 42 and all(f"## {gid}" in register_md for gid in ids))
    check("gap_markdown_fields", all(s in register_md for s in ["**Evidence:**", "**Affected file paths:**", "**Impact:**", "**Root cause:**", "**Proposed solution:**", "**Acceptance criteria:**", "**Required tests:**", "**Classification:**", "**Dependencies:**"]) and register_md.count("**Description:**") == 42)
    check("final_report_phase2", "Phase 2 report" in final_md and "42 gaps" in final_md and all(s in final_md for s in ["phase2-engineering-gap-analysis.md", "gap-register.md", "phase3-execution-plan.md", "verify_phase2.py", "GAP-029", "111", "Not Verified"]) )
    check("test_evidence_phase2", "Phase 2 verification" in test_md and "111 passed" in test_md and "verify_phase2.py" in test_md and "build-output.log" in test_md)
    check("final_report_no_phase2_false_commit_claim", "not pushed" in final_md and "8a15c9e" in final_md)

    # --- Scope: only audit docs/evidence/tools changed vs baseline; no remote move ---
    diff_names = [p for p in git("diff", "--name-only", BASELINE).splitlines() if p]
    # include untracked files too
    status_lines = [ln for ln in git("status", "--porcelain=v1", "-uall").splitlines() if ln]
    untracked = [ln[3:] for ln in status_lines if ln.startswith("?? ")]
    all_changed = sorted(set(diff_names + untracked))
    disallowed = [p for p in all_changed if not (p.startswith("docs/audit/full-system-reverse-engineering/") or p.startswith("tools/audit/"))]
    check("scope_only_audit_docs_tools", not disallowed, disallowed[:10])
    protected_diff = git("diff", "--name-only", BASELINE, "--", "apps", "packages", "reference", "pnpm-lock.yaml", "package.json", "pnpm-workspace.yaml", "docs/api", "docker-compose.yml", "infra").splitlines()
    check("scope_no_operational_or_reference_or_contract_changes", not protected_diff, protected_diff[:10])
    origin_main = git("rev-parse", "origin/main").strip()
    check("scope_remote_baseline_unchanged", origin_main.startswith(BASELINE), origin_main)
    check("scope_no_app_reference_updates", not any(p.startswith(("apps/", "packages/", "reference/")) for p in all_changed))

    result = {
        "phase": "Phase 2 validation",
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "audit_only": True,
        "application_baseline_commit": BASELINE,
        "overall_status": "PASS" if not errors else "FAIL",
        "checks_total": len(checks),
        "checks_passed": sum(1 for c in checks if c["passed"]),
        "checks_failed": len(errors),
        "errors": errors,
        "evidence_sha256": {
            p.name: sha(p)
            for p in sorted(EV.glob("*"))
            if p.is_file() and p.name != OUT.name
        },
        "checks": checks,
    }
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: result[k] for k in ("phase", "overall_status", "checks_total", "checks_passed", "checks_failed", "errors")}, ensure_ascii=False, indent=2))
    return 0 if not errors else 1


if __name__ == "__main__":
    sys.exit(main())
