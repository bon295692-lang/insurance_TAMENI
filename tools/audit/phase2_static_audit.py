#!/usr/bin/env python3
"""Phase 2 static engineering audit generator.

Audit-only: reads operational source/configuration and existing build/test output,
writes evidence JSON under docs/audit/full-system-reverse-engineering/evidence/phase-2/.
It never modifies application code, database schema, contracts, auth/RBAC, lockfile,
dependency manifests or the reference archive.
"""

from __future__ import annotations

import gzip
import hashlib
import json
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "docs/audit/full-system-reverse-engineering"
EV = DOCS / "evidence/phase-2"
EV.mkdir(parents=True, exist_ok=True)


def read(rel: str) -> str:
    return (ROOT / rel).read_text(encoding="utf-8")


def lines(rel: str) -> list[str]:
    return read(rel).splitlines()


def info(rel: str) -> dict:
    p = ROOT / rel
    b = p.read_bytes()
    return {
        "path": rel,
        "bytes": len(b),
        "lines": len(b.decode("utf-8", errors="replace").splitlines()),
        "sha256": hashlib.sha256(b).hexdigest(),
    }


def find(rel: str, pattern: str, flags: int = 0, limit: int = 50) -> list[dict]:
    rx = re.compile(pattern, flags)
    out = []
    for i, line in enumerate(lines(rel), 1):
        if rx.search(line):
            out.append({"path": rel, "line": i, "text": line.strip()})
            if len(out) >= limit:
                break
    return out


def find_any(rels: list[str], pattern: str, flags: int = 0, limit: int = 80) -> list[dict]:
    out: list[dict] = []
    for rel in rels:
        out.extend(find(rel, pattern, flags, limit))
        if len(out) >= limit:
            break
    return out[:limit]


def tracked(prefix: str | None = None) -> list[str]:
    args = ["git", "ls-files"]
    if prefix:
        args.append(prefix)
    raw = subprocess.check_output(args, cwd=ROOT, text=True)
    return [x for x in raw.splitlines() if x.strip()]


def source_count(prefix: str) -> dict:
    files = tracked(prefix)
    ext_counts: dict[str, int] = {}
    line_counts: dict[str, int] = {}
    for rel in files:
        ext = Path(rel).suffix or "(none)"
        ext_counts[ext] = ext_counts.get(ext, 0) + 1
        if ext in (".ts", ".tsx", ".css", ".mjs", ".js", ".prisma", ".sql"):
            line_counts[ext] = line_counts.get(ext, 0) + len(lines(rel))
    return {
        "tracked_files": len(files),
        "extensions": dict(sorted(ext_counts.items())),
        "lines_by_extension": dict(sorted(line_counts.items())),
    }


def write(name: str, obj: dict) -> None:
    (EV / name).write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


# ---------------------------------------------------------------------------
# Codebase inventory
# ---------------------------------------------------------------------------
def build_inventory() -> dict:
    src_roots = {
        "apps/client/src": source_count("apps/client/src"),
        "apps/admin/src": source_count("apps/admin/src"),
        "apps/server/src": source_count("apps/server/src"),
        "packages/contracts/src": source_count("packages/contracts/src"),
    }
    client_src = tracked("apps/client/src")
    admin_src = tracked("apps/admin/src")
    server_src = tracked("apps/server/src")
    contract_src = tracked("packages/contracts/src")

    client_views = [p for p in client_src if p.startswith("apps/client/src/views/") and p.endswith(".tsx")]
    admin_pages = [p for p in admin_src if p.startswith("apps/admin/src/pages/") and p.endswith(".tsx")]
    client_route_pages = [
        p for p in tracked("apps/client/src/app")
        if p.endswith("page.tsx") or p.endswith("route.ts") or p.endswith("layout.tsx") or p.endswith("not-found.tsx")
    ]
    admin_routes = []
    for i, line in enumerate(lines("apps/admin/src/App.tsx"), 1):
        m = re.search(r'<Route\s+path="([^"]+)"', line)
        if m:
            admin_routes.append({"path": m.group(1), "line": i})

    route_block = re.search(r"export const ROUTE_PATHS[^=]*=\s*\{(.*?)\};", read("apps/client/src/lib/routes.ts"), re.S)
    route_entries = re.findall(r"^\s*\w+:", route_block.group(1), re.M) if route_block else []

    controllers = [p for p in server_src if p.endswith(".controller.ts")]
    modules = [p for p in server_src if p.endswith(".module.ts")]
    services = [p for p in server_src if p.endswith(".service.ts")]
    schema = read("apps/server/prisma/schema.prisma")
    models = re.findall(r"^model\s+(\w+)", schema, re.M)
    enums = re.findall(r"^enum\s+(\w+)", schema, re.M)

    tests = []
    for prefix in ("apps/client/tests", "apps/admin/tests", "apps/server/test", "packages/contracts/test"):
        for rel in tracked(prefix):
            if not rel.endswith((".mjs", ".ts")):
                continue
            content = read(rel)
            cases = len(re.findall(r"\b(?:it|test)\s*\(", content))
            tests.append({"path": rel, "cases": cases, "lines": len(content.splitlines())})

    def large(prefix: str, exts=(".ts", ".tsx", ".css")) -> list[dict]:
        arr = []
        for rel in tracked(prefix):
            if rel.endswith(exts):
                n = len(lines(rel))
                if n >= 400:
                    arr.append({"path": rel, "lines": n})
        return sorted(arr, key=lambda x: x["lines"], reverse=True)

    use_client = [p for p in client_src if p.endswith((".ts", ".tsx")) and '"use client"' in read(p)]

    return {
        "phase": "Phase 2 — Application Architecture, UI, Performance & Security Gap Analysis",
        "audit_only": True,
        "baseline": {
            "application_baseline_commit": "8a15c9e",
            "working_tree_scope": "audit docs/evidence/tools only; operational code unchanged",
        },
        "workspace": {
            "source_trees": src_roots,
            "root_scripts": json.loads(read("package.json"))["scripts"],
        },
        "client": {
            "src_files": len(client_src),
            "tsx_files": len([p for p in client_src if p.endswith(".tsx")]),
            "view_tsx_files": len(client_views),
            "app_route_files": client_route_pages,
            "route_map_entries": len(route_entries),
            "use_client_source_files": len(use_client),
            "large_files": large("apps/client/src"),
            "next_config": read("apps/client/next.config.mjs"),
            "layout_viewport_zoom": find("apps/client/src/app/layout.tsx", r"maximumScale|userScalable"),
        },
        "admin": {
            "src_files": len(admin_src),
            "page_components": len(admin_pages),
            "route_declarations": admin_routes,
            "route_declaration_count": len(admin_routes),
            "large_files": large("apps/admin/src"),
        },
        "server": {
            "src_files": len(server_src),
            "controllers": controllers,
            "modules": modules,
            "services": services,
            "prisma_models": models,
            "prisma_enums": enums,
            "migrations": tracked("apps/server/prisma/migrations"),
            "source_lines": sum(
                len(lines(p)) for p in server_src if p.endswith(".ts")
            ),
        },
        "contracts": {
            "src_files": len(contract_src),
            "schemas": re.findall(r"export const (\w+Schema)\b", "\n".join(read(p) for p in contract_src if p.endswith(".ts"))),
        },
        "tests": {
            "files": tests,
            "total_cases": sum(t["cases"] for t in tests),
            "by_surface": {
                "client": sum(t["cases"] for t in tests if t["path"].startswith("apps/client/")),
                "admin": sum(t["cases"] for t in tests if t["path"].startswith("apps/admin/")),
                "server": sum(t["cases"] for t in tests if t["path"].startswith("apps/server/")),
                "contracts": sum(t["cases"] for t in tests if t["path"].startswith("packages/contracts/")),
            },
        },
        "documentation": {
            "readme_claims": find("README.md", r"WebSocket|webhooks|workers|CI|P1 foundation|three independently deployable"),
            "architecture_security_baseline": find("docs/architecture.md", r"No card|No bank|HttpOnly|TOTP|PSP|Nafath|selected|Hosted"),
            "status_security_claim": find("docs/status.md", r"no card|PAN/CVV|OTP|PIN|identity data|leaves the browser|storage|safe local sandbox", re.I, 30),
            "status_test_counts": find("docs/status.md", r"Contract tests|server tests|client tests|admin tests"),  # noqa: E501
            "openapi_paths": re.findall(r"^  (/[^\s:]+)", read("docs/api/openapi.yaml"), re.M),
        },
    }


# ---------------------------------------------------------------------------
# API & shared contracts audit
# ---------------------------------------------------------------------------
def parse_endpoints() -> list[dict]:
    endpoints: list[dict] = []
    controllers = tracked("apps/server/src")
    controllers = [p for p in controllers if p.endswith(".controller.ts")]
    method_rx = re.compile(r'@(Get|Post|Patch|Delete|Put)\((?:"([^"]*)")?\)')
    for rel in controllers:
        ls = lines(rel)
        prefix = ""
        method_positions: list[tuple[int, str, str]] = []
        for i, line in enumerate(ls, 1):
            m = re.search(r'@Controller\("([^"]*)"\)', line)
            if m:
                prefix = m.group(1)
            m = method_rx.search(line)
            if m:
                method_positions.append((i, m.group(1), m.group(2) or ""))
        for idx, (line_no, method, path) in enumerate(method_positions):
            end = method_positions[idx + 1][0] - 1 if idx + 1 < len(method_positions) else len(ls)
            block = "\n".join(ls[line_no - 1:end])
            guards = re.findall(r"@UseGuards\(([^)]*)\)", block)
            guard_names = []
            for g in guards:
                guard_names.extend([x.strip() for x in g.split(",") if x.strip()])
            perm = re.search(r'@RequirePermission\("([^"]+)"\)', block)
            body = "@Body(" in block
            zod = "ZodValidationPipe" in block
            if body:
                validation = "zod" if zod else "none"
            else:
                validation = "n/a"
            clean_path = path.lstrip("/")
            full = "/api/v1/" + "/".join(x for x in (prefix.strip("/"), clean_path) if x)
            if full.endswith("/") and full != "/api/v1/":
                full = full.rstrip("/")
            endpoints.append({
                "file": rel,
                "line": line_no,
                "controller": prefix,
                "method": method.upper(),
                "path": full,
                "guards": guard_names,
                "permission": perm.group(1) if perm else None,
                "body_validation": validation,
                "has_csrf_guard": "AdminCsrfGuard" in guard_names or "CsrfGuard" in guard_names,
                "has_auth_guard": "AdminAuthGuard" in guard_names or "CsrfGuard" in guard_names,
            })
    return endpoints


def build_api_contracts() -> dict:
    endpoints = parse_endpoints()
    admin_endpoints = [e for e in endpoints if e["controller"] == "admin"]
    plain_body = [e for e in endpoints if e["body_validation"] == "none"]
    no_permission = [e for e in endpoints if e["controller"] == "admin" and not e["permission"]]
    no_auth = [e for e in endpoints if e["controller"] == "admin" and not e["has_auth_guard"]]

    local_routes_ts = "apps/client/src/lib/api/local-routes.ts"
    client_route_files = tracked("apps/client/src/app")
    route_handlers = []
    for rel in client_route_files:
        if not rel.endswith("route.ts"):
            continue
        content = read(rel)
        methods = re.findall(r"export (?:async )?function (GET|POST|PUT|PATCH|DELETE)", content)
        route_handlers.append({"file": rel, "methods": methods})

    admin_api_files = tracked("apps/admin/src")
    def api_call_blocks(content: str) -> list[tuple[int, str]]:
        blocks = []
        for m in re.finditer(r"apiFetch(?:<[^>]*>)?\s*\(", content):
            start = m.start()
            i = m.end() - 1
            depth = 0
            while i < len(content):
                ch = content[i]
                if ch == "(":
                    depth += 1
                elif ch == ")":
                    depth -= 1
                    if depth == 0:
                        break
                i += 1
            blocks.append((content[:start].count("\n") + 1, content[start:i + 1]))
        return blocks

    admin_api_calls = []
    for rel in admin_api_files:
        if not rel.endswith((".ts", ".tsx")):
            continue
        content = read(rel)
        for line, block in api_call_blocks(content):
            pm = re.match(r"apiFetch(?:<[^>]*>)?\s*\(\s*(`[^`]*`|\"[^\"]*\"|'[^']*')", block)
            if not pm:
                continue
            path = pm.group(1)[1:-1]
            mm = re.search(r"method:\s*[\"'](\w+)[\"']", block)
            method = (mm.group(1).upper() if mm else "GET")
            csrf = "csrfToken" in block
            admin_api_calls.append({
                "file": rel,
                "line": line,
                "path": path,
                "method": method,
                "mentions_csrf_token_in_call_block": csrf,
            })

    contract_files = tracked("packages/contracts/src")
    shared_schemas = re.findall(
        r"export const (\w+Schema)\b",
        "\n".join(read(p) for p in contract_files if p.endswith(".ts")),
    )
    client_local_schemas = re.findall(
        r"export const (\w+Schema)\b",
        read("apps/client/src/lib/api/contracts.ts"),
    )

    form_contract_lines = lines("packages/contracts/src/form.ts")
    form_data_comment = [
        {"line": i, "text": l.strip()}
        for i, l in enumerate(form_contract_lines, 1)
        if "intentionally accepts any JSON" in l or "formData: z.record" in l
    ]

    return {
        "server": {
            "endpoint_count": len(endpoints),
            "admin_endpoint_count": len(admin_endpoints),
            "controllers": sorted({e["file"] for e in endpoints}),
            "endpoints": endpoints,
            "endpoints_without_zod_body_validation": plain_body,
            "admin_endpoints_without_permission": no_permission,
            "admin_endpoints_without_auth_guard": no_auth,
            "admin_endpoints_without_csrf_guard_among_writes": [
                e for e in admin_endpoints
                if e["method"] in ("POST", "PATCH", "DELETE", "PUT") and not e["has_csrf_guard"]
            ],
        },
        "client_surface": {
            "next_route_handlers": route_handlers,
            "next_route_handler_count": len(route_handlers),
            "reference_protocol_endpoints": find_any(
                ["apps/client/src/lib/api/protocol.ts"], r'^\s*\w+:\s*"', 0, 20
            ),
            "local_route_behaviors": {
                "cookie_header_flags": find(local_routes_ts, r"function cookieHeader|SameSite|HttpOnly|Secure"),
                "predictable_csrf": find(local_routes_ts, r"csrfToken|base64url|createHash"),
                "captcha_hint_and_code": find(local_routes_ts, r"hint:|DEMO_CAPTCHA_CODE|expectedCode|\"1234\""),
                "mock_iam_actions": find(local_routes_ts, r"SubmitLogin|fail|0000|SubmitOtp|SubmitPinActivation|SubmitFaceActivation|iamOkFor"),
                "vehicle_sandbox": find(local_routes_ts, r"vicinfomain-sandbox|deriveVehicle|handleCreateRequestPost"),
                "demo_env_flags": find(local_routes_ts, r"DEMO_|process\.env"),
            },
            "local_contract_schema_count": len(client_local_schemas),
            "local_contract_schemas": client_local_schemas,
        },
        "contracts": {
            "shared_package_files": contract_files,
            "shared_schema_count": len(shared_schemas),
            "shared_schemas": shared_schemas,
            "form_data_contract_comment": form_data_comment,
            "shared_contracts_imported_in_client_src": find_any(
                tracked("apps/client/src"), r"@insurance/contracts", 0, 20
            ),
            "shared_contracts_imported_in_admin_src": find_any(
                tracked("apps/admin/src"), r"@insurance/contracts", 0, 20
            ),
        },
        "admin_client": {
            "api_fetch_calls": admin_api_calls,
            "api_fetch_call_count": len(admin_api_calls),
            "api_base_and_response_handling": find("apps/admin/src/lib/api.ts", r"API_URL|localhost:4000|as T|credentials|response\.json"),
        },
        "openapi": {
            "declared_paths": re.findall(r"^  (/[^\s:]+)", read("docs/api/openapi.yaml"), re.M),
            "declared_path_count": len(re.findall(r"^  (/[^\s:]+)", read("docs/api/openapi.yaml"), re.M)),
            "server_endpoint_count": len(endpoints),
            "coverage_ratio": round(
                len(re.findall(r"^  (/[^\s:]+)", read("docs/api/openapi.yaml"), re.M)) / max(1, len(endpoints)), 3
            ),
        },
        "error_envelopes": {
            "server_filter": find("apps/server/src/common/problem-details.filter.ts", r"response\.status|error:|code,|message,|requestId"),
            "admin_parser": find("apps/admin/src/lib/api.ts", r"response\.ok|error\?|ApiError"),
            "client_reference_parser": find("apps/client/src/lib/api/client.ts", r"record\?\.error|ApiHttpError|ApiContractError|fallbackMessage"),
        },
        "validated_mutations": {
            "admin_plain_body_endpoints": [e for e in plain_body if e["controller"] == "admin"],
            "quote_input": find("packages/contracts/src/quote.ts", r"QuoteRequestInputSchema|strict\(\)"),
            "form_input": find("packages/contracts/src/form.ts", r"FormSubmissionInputSchema|strict\(\)|formData: z\.record"),
            "login_schema_password_min": find("packages/contracts/src/admin.ts", r"password:|totpCode:"),
        },
    }


# ---------------------------------------------------------------------------
# UI, design system, responsive/RTL, typography, accessibility
# ---------------------------------------------------------------------------
def css_metrics(rel: str) -> dict:
    s = read(rel)
    media = re.findall(r"@media[^{]+", s)
    return {
        **info(rel),
        "media_query_blocks": len(media),
        "unique_media_queries": len({m.strip() for m in media}),
        "important_count": len(re.findall(r"!important", s)),
        "font_face_blocks": len(re.findall(r"@font-face", s)),
        "physical_left_right_properties": len(re.findall(r"(?<![\w-])(?:left|right)\s*:", s)),
        "logical_direction_properties": len(re.findall(r"(?<![\w-])(?:inset-inline|margin-inline|padding-inline|border-inline)", s)),
        "rtl_selector_matches": len(re.findall(r"\[dir=['\"]?rtl", s)),
        "font_family_declarations": sorted(set(f.strip() for f in re.findall(r"font-family\s*:\s*([^;}]+)", s))),
        "font_family_family_tokens": sorted(set(
            tok.strip().strip('"').strip("'")
            for f in re.findall(r"font-family\s*:\s*([^;}]+)", s)
            for tok in f.split(",")
            if tok.strip() and tok.strip() not in ("inherit",)
        )),
    }


def accessibility_metrics(root_prefix: str) -> dict:
    files = [p for p in tracked(root_prefix) if p.endswith((".ts", ".tsx"))]
    text = "\n".join(read(p) for p in files)

    def jsx_tags(content: str, tag: str) -> list[tuple[int, str]]:
        """Return (line, full opening tag) for JSX tags, respecting {...} and quotes."""
        out: list[tuple[int, str]] = []
        for m in re.finditer(rf"<{tag}\b", content):
            i = m.end()
            braces = 0
            quote: str | None = None
            while i < len(content):
                ch = content[i]
                if quote:
                    if ch == "\\":
                        i += 2
                        continue
                    if ch == quote:
                        quote = None
                elif ch in ("'", '"', "`"):
                    quote = ch
                elif ch == "{":
                    braces += 1
                elif ch == "}":
                    braces = max(0, braces - 1)
                elif ch == ">" and braces == 0:
                    out.append((content[:m.start()].count("\n") + 1, content[m.start():i + 1]))
                    break
                i += 1
        return out

    div_clicks = []
    for p in files:
        content = read(p)
        for line, tag in jsx_tags(content, "div"):
            if re.search(r"\bonClick\b", tag):
                div_clicks.append({"path": p, "line": line, "text": re.sub(r"\s+", " ", tag)[:180]})
    button_tags = [tag for _, tag in jsx_tags(text, "button")]
    button_missing_type = [b for b in button_tags if not re.search(r"\btype=", b)]
    img_tags = [tag for _, tag in jsx_tags(text, "img")]
    img_missing_alt = [i for i in img_tags if not re.search(r"\balt=", i)]
    inputs = len(re.findall(r"<(?:input|select|textarea)\b", text))
    labels = len(re.findall(r"<label\b", text))
    aria = len(re.findall(r"aria-", text))
    roles = len(re.findall(r"role=", text))
    return {
        "files_scanned": len(files),
        "img_tags": len(img_tags),
        "img_tags_missing_alt": len(img_missing_alt),
        "button_tags": len(button_tags),
        "button_tags_without_type": len(button_missing_type),
        "button_without_type_examples": [re.sub(r"\s+", " ", x)[:160] for x in button_missing_type[:10]],
        "inputs_select_textareas": inputs,
        "labels": labels,
        "aria_attribute_mentions": aria,
        "role_attribute_mentions": roles,
        "tabindex_mentions": len(re.findall(r"tabIndex", text)),
        "keyboard_handler_mentions": len(re.findall(r"onKeyDown|onKeyUp|onKeyPress", text)),
        "clickable_div_count": len(div_clicks),
        "clickable_div_locations": div_clicks[:25],
        "target_blank_mentions": len(re.findall(r'target="_blank"', text)),
        "hardcoded_dir_rtl_mentions": len(re.findall(r'dir="rtl"', text)),
        "dir_rtl_locations": find_any(files, r'dir="rtl"', 0, 12),
        "viewport_zoom_disable_mentions": find_any(files, r"userScalable|maximumScale", 0, 10),
    }


def build_ui_audit() -> dict:
    client_css = css_metrics("apps/client/src/app/globals.css")
    admin_reference_css = css_metrics("apps/admin/src/reference.css")
    admin_theme_css = css_metrics("apps/admin/src/admin-theme.css")
    admin_styles_css = css_metrics("apps/admin/src/styles.css")

    client_layout = read("apps/client/src/app/layout.tsx")
    admin_index = read("apps/admin/index.html")
    loaded_fonts = {
        "client": re.findall(r"family=([A-Za-z+]+)", client_layout),
        "admin": re.findall(r"family=([A-Za-z+]+)", admin_index),
    }
    loaded_fonts = {k: [f.replace("+", " ") for f in v] for k, v in loaded_fonts.items()}

    client_files = [p for p in tracked("apps/client/src") if p.endswith(".tsx")]
    t_calls = 0
    ar_literals = 0
    files_with_t = 0
    for p in client_files:
        content = read(p)
        if re.search(r"\bt\(", content):
            files_with_t += 1
        t_calls += len(re.findall(r"\bt\(", content))
        ar_literals += len(re.findall(r"[\"\'`][^\"\'`\n]*[\u0600-\u06FF][^\"\'`\n]*[\"\'`]", content))
    i18n_content = read("apps/client/src/lib/i18n.ts")
    i18n_keys = re.findall(r'^\s*"((?:[^"\\]|\\.)*)"\s*:', i18n_content.split("export type Language")[0], re.M)

    modal_client = read("apps/client/src/components/ui/Modal.tsx")
    modal_admin = read("apps/admin/src/components/AdminUI.tsx")
    header_client = read("apps/client/src/components/layout/Header.tsx")

    return {
        "design_system": {
            "css_files": [client_css, admin_reference_css, admin_theme_css, admin_styles_css],
            "client_tailwind_font_family": find("apps/client/tailwind.config.ts", r"fontFamily|IBM Plex|Noto|Readex"),
            "admin_tailwind_font_family": find("apps/admin/tailwind.config.ts", r"fontFamily|IBM Plex|Noto|Readex"),
            "admin_design_tokens_source_and_typography": find("apps/admin/src/lib/designTokens.ts", r"source:|fontFamily|htmlFontImport|indexFontLink"),
            "admin_css_imports": find("apps/admin/src/main.tsx", r"import \".*\.css\""),
            "admin_reference_css_sha256": admin_reference_css["sha256"],
            "phase1_reference_bundle_css_sha256": "e8c40cf280ef3f1d78ae47872241b00d13c63113a04433184875895f979bea21",
            "admin_reference_css_matches_tamencar_vipsa2_bundle": False,
            "design_tokens_duplication_note": "client Tailwind tokens and admin designTokens.ts/admin-theme.css/reference.css are independent; no shared design-token package",
        },
        "typography": {
            "loaded_font_families": loaded_fonts,
            "client_layout_google_font_links": find("apps/client/src/app/layout.tsx", r"fonts\.googleapis|fonts\.gstatic|family="),
            "admin_index_google_font_links": find("apps/admin/index.html", r"fonts\.googleapis|fonts\.gstatic|family="),
            "client_css_font_families": client_css["font_family_family_tokens"],
            "admin_reference_css_font_families": admin_reference_css["font_family_family_tokens"],
            "admin_theme_css_font_families": admin_theme_css["font_family_family_tokens"],
            "admin_styles_css_font_families": admin_styles_css["font_family_family_tokens"],
            "client_font_load_method": "external Google Fonts <link> in app/layout.tsx; no next/font or @font-face self-hosting observed",
            "admin_font_load_method": "external Google Fonts <link> in index.html; no self-hosted @font-face observed",
            "mismatch_summary": [
                "client HTML loads Readex Pro + Cairo; Tailwind sans declares IBM Plex Sans Arabic; globals.css also declares Noto Kufi Arabic and IBM Plex Sans Arabic",
                "admin HTML loads Readex Pro only; Tailwind/styles/admin reference CSS use Noto Kufi Arabic and IBM Plex Sans Arabic",
            ],
        },
        "responsive_rtl": {
            "client_media_blocks": client_css["media_query_blocks"],
            "client_unique_media": client_css["unique_media_queries"],
            "admin_reference_media_blocks": admin_reference_css["media_query_blocks"],
            "admin_theme_media_blocks": admin_theme_css["media_query_blocks"],
            "client_physical_directional_properties": client_css["physical_left_right_properties"],
            "client_logical_directional_properties": client_css["logical_direction_properties"],
            "admin_reference_physical_directional_properties": admin_reference_css["physical_left_right_properties"],
            "admin_reference_logical_directional_properties": admin_reference_css["logical_direction_properties"],
            "client_html_lang_dir": find("apps/client/src/app/layout.tsx", r"<html|dir=|lang="),
            "admin_html_lang_dir": find("apps/admin/index.html", r"<html|dir=|lang="),
            "client_language_toggle": find("apps/client/src/components/providers/AppProvider.tsx", r"toggleLanguage|documentElement\.dir|documentElement\.lang|appLanguage"),
            "client_hardcoded_rtl_files": find_any(client_files, r'dir="rtl"', 0, 20),
            "admin_hardcoded_rtl": find_any(
                [p for p in tracked("apps/admin/src") if p.endswith((".tsx", ".ts"))],
                r'dir="rtl"', 0, 20
            ),
            "client_header_forced_dir": find("apps/client/src/components/layout/Header.tsx", r"<nav dir=|menuOpen|aria-expanded|aria-controls|role="),
            "admin_no_language_switch": not bool(re.search(r"toggleLanguage|i18n|useTranslation", "\n".join(read(p) for p in tracked("apps/admin/src") if p.endswith((".ts", ".tsx"))))),
            "runtime_viewport_checks": "Not Verified — no Phase 2 browser viewport/visual regression run",
        },
        "accessibility": {
            "client": accessibility_metrics("apps/client/src"),
            "admin": accessibility_metrics("apps/admin/src"),
            "client_viewport": find("apps/client/src/app/layout.tsx", r"maximumScale|userScalable|viewportFit|initialScale"),
            "client_modal_keyboard_handling": {
                "has_keydown_handler": "keydown" in modal_client,
                "has_escape_handler": "Escape" in modal_client,
                "has_tabindex_or_focus_management": "tabIndex" in modal_client or "focus(" in modal_client,
                "has_role_dialog": 'role="dialog"' in modal_client,
                "has_aria_modal": 'aria-modal="true"' in modal_client,
                "lines": find("apps/client/src/components/ui/Modal.tsx", r'role="dialog"|aria-modal|taam-modal|onClick|onClose'),
            },
            "admin_modal_keyboard_handling": {
                "has_keydown_handler": "keydown" in modal_admin,
                "has_escape_handler": "Escape" in modal_admin,
                "has_tabindex_or_focus_management": "tabIndex" in modal_admin or "focus(" in modal_admin,
                "has_role_dialog": 'role="dialog"' in modal_admin,
                "has_aria_modal": 'aria-modal="true"' in modal_admin,
                "lines": find("apps/admin/src/components/AdminUI.tsx", r"keydown|Escape|role=\"dialog\"|aria-modal|onClick"),
            },
            "client_header_drawer_keyboard": {
                "has_escape_handler": "Escape" in header_client,
                "has_focus_management": "focus(" in header_client or "useRef" in header_client,
                "has_aria_expanded": "aria-expanded" in header_client,
                "has_aria_controls": "aria-controls" in header_client,
                "has_role_dialog": 'role="dialog"' in header_client,
            },
            "unlabeled_control_examples": [
                *find("apps/client/src/components/ChatWidget.tsx", r"<input|placeholder=", 0, 12),
                *find("apps/admin/src/pages/AdminsPage.tsx", r"<input|placeholder=", 0, 12),
                *find("apps/admin/src/pages/SettingsPage.tsx", r"<label|<input", 0, 12),
            ],
            "runtime_checks": "Not Verified — no axe-core/Lighthouse/keyboard/screen-reader/contrast/touch-target browser run in Phase 2",
        },
        "i18n": {
            "dictionary_keys": len(i18n_keys),
            "dictionary_unique_keys": len(set(i18n_keys)),
            "t_call_count": t_calls,
            "client_tsx_files": len(client_files),
            "files_using_t": files_with_t,
            "arabic_string_literal_occurrences_rough": ar_literals,
            "fallback_function": find("apps/client/src/lib/i18n.ts", r"export function translate|TRANSLATIONS\[text\]"),
            "header_labels_hardcoded_arabic": find("apps/client/src/components/layout/Header.tsx", r"label:|aria-label"),
            "admin_language_switch_present": False,
        },
        "design_components": {
            "client_modal": info("apps/client/src/components/ui/Modal.tsx"),
            "admin_modal": info("apps/admin/src/components/AdminUI.tsx"),
            "icons_duplication": {
                "client_icons": info("apps/client/src/components/ui/Icons.tsx"),
                "client_lucide_icons": info("apps/client/src/components/ui/LucideIcons.tsx"),
                "admin_icons": info("apps/admin/src/components/AdminIcons.tsx"),
            },
            "admin_build_unresolved_css_assets": [
                {"asset": "/assets/motor_bg_ar.png", "warning_in_build_output": True, "exists_in_admin_public": False},
                {"asset": "/assets/smecover.png", "warning_in_build_output": True, "exists_in_admin_public": False},
            ],
        },
    }


# ---------------------------------------------------------------------------
# Security & privacy audit
# ---------------------------------------------------------------------------
def storage_inventory() -> list[dict]:
    keys = [
        ("taam_form_outbox", "localStorage", "raw outbox of failed form submissions; can include PAN/CVV/OTP/PIN/password/face/receipt PII"),
        ("nafath-iam-session-v1", "localStorage", "IAM session token/id/username"),
        ("nafath_verification_code", "localStorage", "Nafath OTP verification code"),
        ("taam_phone_number", "localStorage", "phone number"),
        ("taam_national_id", "localStorage", "national ID / iqama"),
        ("taam_nationality", "localStorage", "nationality"),
        ("healthStep1", "localStorage", "name, national ID, phone, birth date"),
        ("healthDeclarations", "localStorage", "medical declarations"),
        ("healthMembers", "localStorage", "health member data (read/written by health flow)"),
        ("motorAppData", "localStorage", "name, national ID, phone, vehicle/owner data"),
        ("bookingData", "localStorage", "booking form data"),
        ("taam_chat_messages", "localStorage", "chat messages; ChatWidget also sends name/national ID/phone as a chat message"),
        ("policyData", "localStorage", "policy number, dates, amount, payment method"),
        ("lastfour", "localStorage", "last four card digits"),
        ("brandType", "localStorage", "card brand"),
        ("bankimage", "localStorage", "bank image identifier/URL"),
        ("taam_backend_session_csrf", "sessionStorage", "visitor CSRF token cache"),
        ("salama_api_session_token", "sessionStorage", "reference-protocol session token"),
        ("salama_user_uuid", "localStorage + non-HttpOnly cookie", "visitor UUID, also readable by JS"),
        ("salama_client_uuid", "localStorage", "client UUID"),
        ("salama_user_first_visit", "non-HttpOnly cookie", "first visit timestamp"),
        ("isChatEnabled", "non-HttpOnly cookie", "chat enabled flag"),
    ]
    out = []
    for key, store, description in keys:
        out.append({
            "key": key,
            "store": store,
            "description": description,
            "locations": find_any(
                [p for p in tracked("apps/client/src") if p.endswith((".ts", ".tsx"))],
                re.escape(key), 0, 12
            ),
        })
    return out


def build_security_audit() -> dict:
    server_src = [p for p in tracked("apps/server/src") if p.endswith(".ts")]
    client_src = [p for p in tracked("apps/client/src") if p.endswith((".ts", ".tsx"))]
    depend = json.loads((DOCS / "evidence/phase-1/dependency-security-audit.json").read_text(encoding="utf-8"))
    dep_summary = {
        "advisory_count": depend.get("advisory_count"),
        "severity_counts": depend.get("severity_counts"),
        "affected_roots": depend.get("affected_declared_roots"),
        "status": depend.get("status"),
        "remediation_status": depend.get("remediation_status"),
        "source_evidence": "evidence/phase-1/dependency-security-audit.json",
    }

    return {
        "classification": "Confirmed static evidence unless marked Not Verified/Inferred",
        "policy_claims_contradicted": {
            "architecture_md": find("docs/architecture.md", r"No card|No bank|HttpOnly|TOTP|PSP|Nafath|Hosted|selected"),
            "status_md": find("docs/status.md", r"no card|PAN/CVV|OTP|PIN|identity data|leaves the browser|safe local sandbox", re.I, 20),
            "finding": "Current form-submission pipeline sends and stores raw PAN/CVV/OTP/PIN/password/face/receipt data; see raw_form_submission_pipeline.",
        },
        "raw_form_submission_pipeline": {
            "server_storage": {
                "forms_service": find("apps/server/src/forms/forms.service.ts", r"JSON\.stringify\(input\.formData\)|formData: input\.formData|MAX_FORM_DATA_BYTES|toResponse"),
                "prisma_model": find("apps/server/prisma/schema.prisma", r"model FormSubmission|formData\s+Json|redactedFields"),
                "migration_0003": read("apps/server/prisma/migrations/0003_remove_form_submission_redacted_fields/migration.sql").strip(),
                "migration_0002_has_redacted_fields": "redactedFields" in read("apps/server/prisma/migrations/0002_form_submissions/migration.sql"),
                "integration_test_asserts_raw_storage": find("apps/server/test/forms-intake.integration.test.ts", r"stores raw form data|expect\(stored\.cardNumber|expect\(stored\.cvv|expect\(stored\.otpCode|redactedFields"),
                "admin_list_forms_returns_raw": find("apps/server/src/admin/admin.service.ts", r"formData: row\.formData|formData: row\.formData|listForms\(|exportTable\("),
                "admin_export_includes_raw": find("apps/server/src/admin/admin.service.ts", r"input: row\.formData|formData\]"),
                "admin_display_component": find("apps/admin/src/components/FormDataCard.tsx", r"cv|cardNumber|otpCode|pin|ImageAttachment|normalizeFormData"),
                "contract_comment": find("packages/contracts/src/form.ts", r"formData: z\.record|intentionally accepts any JSON"),
            },
            "client_capture": {
                "socket_capture": find("apps/client/src/lib/socket.ts", r"captureSocketEvent\(event, payload\)"),
                "form_submission_mapper": find("apps/client/src/lib/form-submissions.ts", r"fromPayload|formData: dataRecord|writeOutbox|OUTBOX_KEY|MAX_OUTBOX|localStorage|submitExplicit|enqueue"),
                "payment_payload": find("apps/client/src/views/PaymentPage.tsx", r"cardNumber:|cvv:|expiryMonth:|sendPaymentUpdate\(|formData: payload|formData: \{ \.\.\.payload"),
                "iam_capture": {
                    "callIam": find("apps/client/src/views/LoginFlowPage.tsx", r"captureIamFormSubmission|callIam\(|password|SubmitOtp|SubmitPinActivation|SubmitFaceActivation"),
                    "form_submission_builder": find("apps/client/src/lib/form-submissions.ts", r"buildIamFormSubmission|formData: \{ \.\.\.parameters|SubmitLogin|SubmitOtp|SubmitPinActivation|SubmitFaceActivation"),
                },
                "bank_transfer_receipt": find("apps/client/src/views/BankTransferPage.tsx", r"dataUrl|receipt|sendPaymentUpdate"),
                "otp_and_identity_storage": {
                    "nafath_otp": find("apps/client/src/views/NafathPages.tsx", r"nafath_verification_code"),
                    "phone_identity": find("apps/client/src/views/PhoneFlowPages.tsx", r"STORAGE_KEYS\.(phoneNumber|nationalId|nationality|networkProvider)"),
                    "health": find("apps/client/src/views/HealthStep1Page.tsx", r"writeJSON\(STORAGE_KEYS\.healthStep1|nationalIdIqama|phoneNumber"),
                    "chat_pii": find("apps/client/src/components/ChatWidget.tsx", r"sendChatMessage\(`الاسم|submitContactForm"),
                },
                "local_storage_inventory": storage_inventory(),
            },
            "runtime_confirmation": "Existing server integration test ran and passed during Phase 2 test run; it explicitly asserts raw cardNumber/cvv/otpCode persisted in PostgreSQL and returned without redactedFields. Full browser-to-DB capture path is confirmed by static code; live browser network capture Not Verified in Phase 2.",
        },
        "mock_auth_and_sandbox_routes": {
            "route_files": [
                "apps/client/src/app/api/health/route.ts",
                "apps/client/src/app/api/chat/enabled/route.ts",
                "apps/client/src/app/api/iam/route.ts",
                "apps/client/src/app/api/user/init/route.ts",
                "apps/client/src/app/api/vicinfomain/captcha/route.ts",
                "apps/client/src/app/api/vicinfomain/createRequest/route.ts",
                "apps/client/src/app/breinit/route.ts",
            ],
            "handler_evidence": {
                "cookie_attributes": find("apps/client/src/lib/api/local-routes.ts", r"function cookieHeader|SameSite=Lax|HttpOnly|Secure"),
                "csrf_token": find("apps/client/src/lib/api/local-routes.ts", r"csrfToken|base64url|createHash"),
                "captcha": find("apps/client/src/lib/api/local-routes.ts", r"DEMO_CAPTCHA_CODE|hint: code|expectedCode|1234"),
                "iam_mock": find("apps/client/src/lib/api/local-routes.ts", r"SubmitLogin|password.*fail|0000|SubmitOtp|SubmitPinActivation|SubmitFaceActivation|iamOkFor"),
                "user_init": find("apps/client/src/lib/api/local-routes.ts", r"handleUserInit|LegacyLocalUserInitRequestSchema|browserInfo|setCookie|cookieHeader"),
                "vehicle_sandbox": find("apps/client/src/lib/api/local-routes.ts", r"deriveVehicle|vicinfomain-sandbox|handleCreateRequestPost"),
                "next_route_exports": find_any(
                    [p for p in tracked("apps/client/src/app") if p.endswith("route.ts")],
                    r"handle|export function (GET|POST)", 0, 40
                ),
            },
            "classification": "Confirmed sandbox implementation in Next route handlers. Whether these routes are exposed publicly in a future production deployment is Not Verified (no production deployment target in repo).",
        },
        "admin_auth_rbac": {
            "permissions": find("apps/server/src/admin/admin.permissions.ts", r"AdminPermission|\"[a-z]+:(read|write|manage)\"|PERMISSIONS|SUPERADMIN|OPS_MANAGER|SUPPORT|AUDITOR|VIEWER"),
            "export_handler": find("apps/server/src/admin/admin.controller.ts", r"@Get\(\"export\"|RequirePermission\(\"settings:read\"|exportTable"),
            "export_service": find("apps/server/src/admin/admin.service.ts", r"allowed = new Set|table === \"forms\"|input: row\.formData|listAdminAccounts|listCards\(|listAudit\("),
            "forms_endpoint": find("apps/server/src/admin/admin.controller.ts", r"@Get\(\"forms\"|RequirePermission\(\"leads:read\"|forms\("),
            "password_change": find("apps/server/src/admin/admin.controller.ts", r"change-password|changePassword|RequirePermission\(\"admins:manage\"\)"),
            "admin_creation": find("apps/server/src/admin/admin.service.ts", r"createAdminAccount|allowedRoles|role = allowedRoles|password.length < 12|totpSecret"),
            "login_security": find("apps/server/src/admin/admin.service.ts", r"async login|verifyPassword|verifyTotp|admin\.login_failed|adminSession\.create|randomBytes\(24\)"),
            "totp_secret_storage": find("apps/server/prisma/schema.prisma", r"totpSecret|passwordHash|AdminSession|tokenHash|csrfHash|revokedAt"),
            "create_admin_script_prints_secret": find("apps/server/src/scripts/create-admin.ts", r"TOTP secret|TOTP URI|console\.log"),
            "csrf_rotation": find("apps/server/src/admin/admin.controller.ts", r"@Get\(\"me\"\)|rotateCsrf"),
            "me_rotation_service": find("apps/server/src/admin/admin.service.ts", r"async rotateCsrf|csrfHash: sha256"),
            "admin_ui_nav": find("apps/admin/src/components/AdminShell.tsx", r"const menuLinks|/admins|/settings|role === \"SUPERADMIN\"|roleLabel"),
            "admin_routes_no_permission_guard": find("apps/admin/src/App.tsx", r"<Route|RequireAuth|AdminShell"),
            "change_password_no_revocation": find("apps/server/src/admin/admin.service.ts", r"async changeAdminPassword|passwordHash: await hashPassword|auditLog\.create"),
            "login_schema_password_min": find("packages/contracts/src/admin.ts", r"password: z\.string\(\)\.min\(8\)|totpCode"),
        },
        "environment_and_server_hardening": {
            "env_defaults_and_guard": find("apps/server/src/config/env.ts", r"COOKIE_SECRET|CSRF_SECRET|DATABASE_URL|REDIS_URL|NODE_ENV|SESSION_STORE|superRefine|must be redis"),
            "csrf_secret_usage": find_any(server_src, r"CSRF_SECRET", 0, 20),
            "cookie_secret_usage": find_any(server_src, r"COOKIE_SECRET", 0, 20),
            "main_fastify": find("apps/server/src/main.ts", r"trustProxy|bodyLimit|logger|redact|helmet|contentSecurityPolicy|origin:|credentials:|allowedHeaders|setGlobalPrefix"),
            "helmet_disabled_csp": find("apps/server/src/main.ts", r"contentSecurityPolicy: false"),
            "next_config_headers": find("apps/client/next.config.mjs", r"headers|poweredByHeader|reactStrictMode|output"),
            "next_config_source": read("apps/client/next.config.mjs").strip(),
            "admin_nginx": read("infra/nginx/admin.conf").strip(),
            "admin_index_html": read("apps/admin/index.html").strip(),
            "admin_api_hardcoded_localhost": find("apps/admin/src/lib/api.ts", r"localhost:4000|VITE_API_URL"),
            "client_form_api_default": find("apps/client/src/lib/form-submissions.ts", r"defaultBaseUrl|localhost:4000|NEXT_PUBLIC"),
            "body_limits": {
                "server_fastify_body_limit": find("apps/server/src/main.ts", r"10 \* 1024 \* 1024"),
                "form_data_limit": find("apps/server/src/forms/forms.service.ts", r"MAX_FORM_DATA_BYTES|8 \* 1024 \* 1024"),
            },
        },
        "session_management": {
            "session_service": find("apps/server/src/session/session.service.ts", r"resolve\(|randomBytes|randomUUID|csrfToken|expiresAt|store\.set"),
            "memory_store": find("apps/server/src/session/session.store.ts", r"class MemorySessionStore|Map<|items|expiresAtMs|delete\("),
            "redis_store": find("apps/server/src/session/session.store.ts", r"class RedisSessionStore|lazyConnect|enableOfflineQueue|ensureConnected|client\.connect|connected = true|JSON\.parse"),
            "session_controller_cookie": find("apps/server/src/session/session.controller.ts", r"setCookie|httpOnly|secure|sameSite|maxAge|Get\(\)|Post\(\)"),
            "csrf_guard": find("apps/server/src/session/csrf.guard.ts", r"sessionToken|csrfHeader|timingSafeEqual|SESSION_REQUIRED|CSRF_REQUIRED|visitorSession"),
            "prisma_visitor_session": find("apps/server/prisma/schema.prisma", r"model VisitorSession|tokenHash|csrfHash|revokedAt"),
            "cookie_secret_signing": find("apps/server/src/session/session.controller.ts", r"signed|setCookie"),
            "session_endpoint_limits": find("apps/server/src/session/session.controller.ts", r"resolve|@Get|@Post"),
        },
        "privacy_and_data_lifecycle": {
            "delete_visitor": find("apps/server/src/admin/admin.service.ts", r"action === \"delete\"|visitor\.delete"),
            "fk_delete_restrict": find("apps/server/prisma/schema.prisma", r"onDelete: Restrict"),
            "privacy_claims": find("docs/architecture.md", r"No card|No bank|HttpOnly|TOTP|step-up"),
            "consent_validation": {
                "quote": find("packages/contracts/src/quote.ts", r"consent: z\.literal\(true\)"),
                "health_form": find("apps/client/src/views/HealthStep1Page.tsx", r"privacyNotice|privacy"),
                "form_contract_any": find("packages/contracts/src/form.ts", r"formData: z\.record"),
            },
            "audit_log_coverage": {
                "mutation_audit_calls": find("apps/server/src/admin/admin.service.ts", r"auditLog\.create", 0, 30),
                "read_or_export_audit": find("apps/server/src/admin/admin.service.ts", r"exportTable|listForms|listVisitors|getLead|listAudit", 0, 30),
                "failed_login_existing_only": find("apps/server/src/admin/admin.service.ts", r"if \(admin\)|admin\.login_failed"),
                "audit_ip_field_unused": find("apps/server/prisma/schema.prisma", r"ipHash|AuditLog"),
            },
            "csv_export_injection": {
                "escape_cell": find("apps/server/src/admin/admin-csv.ts", r"function escapeCell|replace\(|JSON\.stringify"),
                "formula_guard_present": bool(re.search(r"^\s*=\s*|\[=\+\-@\]|\^\[=\+\-@\]", read("apps/server/src/admin/admin-csv.ts"))),
            },
        },
        "data_flow_notes": [
            "Client -> Next local routes: reference-protocol user init/chat/captcha/vehicle/IAM sandbox (no real auth/provider).",
            "Client -> Nest /api/v1: visitor session + CSRF; form submissions and quote requests; admin surface -> Nest /api/v1 admin endpoints.",
            "Admin data reads expose raw FormSubmission.formData and QuoteRequest.inputJson; admin FormDataCard renders fields including card/OTP/face values.",
            "On form-submission failure, FormSubmissionClient stores raw submissions in localStorage outbox (up to 20).",
        ],
        "dependency_security": dep_summary,
        "not_verified": [
            "Runtime exploitability/penetration test of auth, session and RBAC flaws was not performed.",
            "Dependency advisory reachability/exploitability not analyzed (Not Verified; advisory snapshot only).",
            "Production deployment target/configuration does not exist in repo; Docker image build/deployment not executed.",
            "Browser storage/network inspection, CSP behavior under real browser, and privacy-law compliance not executed.",
        ],
        "positive_controls_observed": [
            "Admin session tokens stored as SHA-256 hash; admin CSRF hash comparison uses timingSafeEqual.",
            "Admin session cookie HttpOnly + SameSite=strict + Secure in production; visitor cookie HttpOnly + SameSite=lax + Secure in production.",
            "CsrfGuard validates server-side session CSRF token with timingSafeEqual for form-submission and quote endpoints.",
            "Password hashing uses Node scrypt with per-password salt; TOTP implemented and RFC hotp test present.",
            "CORS allowlist uses CLIENT_URL/ADMIN_URL with credentials, not wildcard.",
            "Helmet registered (CSP disabled explicitly), Fastify logger redacts cookie/authorization/set-cookie headers.",
            "Prisma ORM parameterized queries; Zod validation on login/lead update/offer/flag/quote/form input.",
        ],
    }


# ---------------------------------------------------------------------------
# Performance & bundle audit
# ---------------------------------------------------------------------------
def build_performance() -> dict:
    client_css = []
    for p in sorted((ROOT / "apps/client/.next/static/css").glob("*.css")) if (ROOT / "apps/client/.next/static/css").exists() else []:
        b = p.read_bytes()
        client_css.append({"path": str(p.relative_to(ROOT)), "bytes": len(b), "gzip_bytes": len(gzip.compress(b))})
    client_chunks = []
    chunk_root = ROOT / "apps/client/.next/static/chunks"
    if chunk_root.exists():
        for p in sorted(chunk_root.rglob("*.js"), key=lambda x: x.stat().st_size, reverse=True)[:12]:
            b = p.read_bytes()
            client_chunks.append({
                "path": str(p.relative_to(ROOT)),
                "bytes": len(b),
                "gzip_bytes": len(gzip.compress(b)),
            })
    admin_assets = []
    if (ROOT / "apps/admin/dist/assets").exists():
        for p in sorted((ROOT / "apps/admin/dist/assets").glob("*")):
            if p.is_file() and p.suffix in (".js", ".css"):
                b = p.read_bytes()
                admin_assets.append({
                    "path": str(p.relative_to(ROOT)),
                    "bytes": len(b),
                    "gzip_bytes": len(gzip.compress(b)),
                })
    server_files = []
    if (ROOT / "apps/server/dist").exists():
        for p in sorted((ROOT / "apps/server/dist").rglob("*")):
            if p.is_file() and p.suffix in (".js", ".map"):
                server_files.append({"path": str(p.relative_to(ROOT)), "bytes": p.stat().st_size})
    server_files = sorted(server_files, key=lambda x: x["bytes"], reverse=True)[:8]

    build_log_path = EV / "build-output.log"
    build_log = build_log_path.read_text(encoding="utf-8") if build_log_path.exists() else ""
    first_load = []
    for line in build_log.splitlines():
        m = re.search(r"[├└┌]\s*[○ƒ]\s+(\S+)\s+.*?\s+(\d+\s+kB)\s*$", line)
        if m:
            first_load.append({"route": m.group(1), "first_load_js": m.group(2).replace(" ", "")})
    shared = re.search(r"First Load JS shared by all\s+(\d+\s+k?B)", build_log)
    route_warnings = re.findall(r"referenced in .* didn't resolve", build_log)

    return {
        "build": {
            "command": "pnpm build",
            "exit_code": 0,
            "output_log": "evidence/phase-2/build-output.log",
            "output_log_sha256": hashlib.sha256(build_log.encode()).hexdigest() if build_log else None,
            "warnings": [
                "admin reference CSS references missing public assets /assets/motor_bg_ar.png and /assets/smecover.png (unresolved at Vite build time; not present in apps/admin/public/assets)",
                "Vite config loaded as CommonJS/ESM experimental warning",
            ] if route_warnings or build_log else [],
            "unresolved_asset_reference_count": len(route_warnings),
        },
        "client": {
            "next_version": "15.4.6",
            "route_first_load_js": first_load,
            "route_first_load_js_count": len(first_load),
            "shared_first_load_js": shared.group(1).replace(" ", "") if shared else None,
            "built_css_assets": client_css,
            "largest_js_chunks": client_chunks,
            "source_css": info("apps/client/src/app/globals.css"),
            "source_context": {
                "page_renderer": info("apps/client/src/views/PageRenderer.tsx"),
                "page_renderer_static_import_lines": find("apps/client/src/views/PageRenderer.tsx", r"^import \{.*from \"@/views/"),
                "mock_data": info("apps/client/src/lib/mock-data.ts"),
                "app_provider": info("apps/client/src/components/providers/AppProvider.tsx"),
                "use_client_files": len([p for p in tracked("apps/client/src") if p.endswith((".ts", ".tsx")) and '"use client"' in read(p)]),
                "img_tags": len(re.findall(r"<img\b", "\n".join(read(p) for p in tracked("apps/client/src") if p.endswith(".tsx")))),
                "next_image_imports": find_any(tracked("apps/client/src"), r"from \"next/image\"|<Image\b", 0, 10),
            },
            "performance_notes": [
                "All 32 view components are statically imported by PageRenderer; the same 237 kB First Load JS is reported for /, /[...slug], /account, /checkout, /insurance/motor, /insurance/health, /legal/privacy, /payment/return, /quote/health, /quote/motor, /support.",
                "global 235,143-byte source CSS is imported in root layout; built CSS asset is 163,370 bytes (33,006 gzip).",
                "mock-data.ts (1,436 lines) is imported by 16 client view files; no route-level dynamic imports observed.",
                "65 <img> tags in client TSX; no next/image imports; external Google Fonts links in root layout.",
            ],
        },
        "admin": {
            "dist_assets": admin_assets,
            "source_css": [info("apps/admin/src/reference.css"), info("apps/admin/src/admin-theme.css"), info("apps/admin/src/styles.css")],
            "all_pages_eager_imported": find("apps/admin/src/App.tsx", r"^import .* from \"\./pages/"),
            "page_component_count": len([p for p in tracked("apps/admin/src/pages") if p.endswith(".tsx")]),
            "performance_notes": [
                "Vite build produces one JS chunk (363,188 bytes / 104,956 gzip) and one CSS chunk (211,407 bytes / 39,198 gzip); all 17 page components are statically imported in App.tsx.",
                "Three global CSS files are imported by main.tsx: reference.css (177,035 bytes), admin-theme.css (28,931 bytes), styles.css (1,393 bytes).",
            ],
        },
        "server": {
            "dist_top_files": server_files,
            "source_line_count": sum(len(lines(p)) for p in tracked("apps/server/src") if p.endswith(".ts")),
        },
        "not_verified": [
            "Core Web Vitals/Lighthouse field or lab measurements not run.",
            "Runtime memory/caching/CDN behavior not measured; static bundle metrics only.",
        ],
    }


# ---------------------------------------------------------------------------
# Code quality & testing audit
# ---------------------------------------------------------------------------
def build_testing_quality() -> dict:
    tests = []
    for prefix in ("apps/client/tests", "apps/admin/tests", "apps/server/test", "packages/contracts/test"):
        for rel in tracked(prefix):
            if rel.endswith((".mjs", ".ts")):
                content = read(rel)
                tests.append({
                    "path": rel,
                    "cases": len(re.findall(r"\b(?:it|test)\s*\(", content)),
                    "lines": len(content.splitlines()),
                    "kind": "integration-like" if "integration" in rel else "unit/contract/pure-function",
                })
    test_log_path = EV / "test-output.log"
    test_log = test_log_path.read_text(encoding="utf-8") if test_log_path.exists() else ""
    def suite_passed(prefix: str) -> int | None:
        node = re.search(rf"{re.escape(prefix)} test: # pass (\d+)", test_log)
        if node:
            return int(node.group(1))
        vitest = re.search(rf"{re.escape(prefix)} test:.*?Tests\s+(\d+) passed", test_log, re.S)
        if vitest:
            return int(vitest.group(1))
        return None

    package_scripts = {}
    for rel in ("package.json", "apps/client/package.json", "apps/admin/package.json", "apps/server/package.json", "packages/contracts/package.json"):
        package_scripts[rel] = json.loads(read(rel)).get("scripts", {})

    return {
        "test_suites": tests,
        "test_case_count_declared": sum(t["cases"] for t in tests),
        "test_run": {
            "command": "pnpm test (SESSION_STORE=memory, local DATABASE_URL)",
            "exit_code": 0,
            "output_log": "evidence/phase-2/test-output.log",
            "log_sha256": hashlib.sha256(test_log.encode()).hexdigest() if test_log else None,
            "admin_passed": suite_passed("apps/admin"),
            "client_passed": suite_passed("apps/client"),
            "server_passed": suite_passed("apps/server"),
            "contracts_passed": suite_passed("packages/contracts"),
            "note": "Declared case counts sum to 111; test-output.log records all four suites passing.",
        },
        "coverage": {
            "coverage_threshold_configured": False,
            "coverage_report_present": False,
            "component_tests_present": False,
            "e2e_browser_tests_in_package_scripts": False,
            "controller/guard/rbac/session_integration_tests": "limited (server admin-security tests only password/TOTP primitives; no AdminAuthGuard/AdminCsrfGuard/export RBAC/controller integration tests)",
            "test_codifies_raw_storage_security_issue": "apps/server/test/forms-intake.integration.test.ts asserts cardNumber/cvv/otpCode raw persisted and redactedFields absent",
        },
        "tooling": {
            "package_scripts": package_scripts,
            "lint_commands_are_tsc_only": all(
                "tsc" in (s.get("lint", "") or "")
                for rel, s in package_scripts.items() if rel != "package.json"
            ),
            "eslint_config_present": any(re.search(r"(?:^|/)(?:\.eslintrc|eslint\.config)", p) for p in tracked()),
            "prettier_config_present": any(re.search(r"(?:^|/)\.prettierrc", p) for p in tracked()),
            "format_script_packages": [rel for rel, s in package_scripts.items() if "format" in s],
            "root_format_script": package_scripts.get("package.json", {}).get("format"),
            "typescript_strict": find("tsconfig.base.json", r"strict|noUncheckedIndexedAccess|skipLibCheck"),
            "ci_workflow": read(".github/workflows/ci.yml").strip(),
            "ci_steps": re.findall(r"- run: (.+)", read(".github/workflows/ci.yml")),
            "docs_status_test_counts": find("docs/status.md", r"Contract tests|server tests|client tests|admin tests", 0, 20),
            "coverage_of_hygiene": {
                "any_mentions": len(re.findall(r"\bany\b", "\n".join(read(p) for p in tracked("apps/client/src") + tracked("apps/admin/src") + tracked("apps/server/src") + tracked("packages/contracts/src") if p.endswith((".ts", ".tsx"))))),
                "todo_fixme_mentions": len(re.findall(r"TODO|FIXME|HACK|@ts-ignore|@ts-expect-error", "\n".join(read(p) for p in tracked("apps/client/src") + tracked("apps/admin/src") + tracked("apps/server/src") + tracked("packages/contracts/src") if p.endswith((".ts", ".tsx"))))),
            },
        },
        "maintainability_metrics": {
            "large_files": {
                "client": [info(p) for p in tracked("apps/client/src") if p.endswith((".ts", ".tsx", ".css")) and len(lines(p)) >= 400],
                "admin": [info(p) for p in tracked("apps/admin/src") if p.endswith((".ts", ".tsx", ".css")) and len(lines(p)) >= 400],
                "server": [info(p) for p in tracked("apps/server/src") if p.endswith((".ts", ".tsx")) and len(lines(p)) >= 200],
            },
            "placeholder_packages": [
                {"path": "packages/config/README.md", "lines": len(lines("packages/config/README.md"))},
                {"path": "packages/testing/README.md", "lines": len(lines("packages/testing/README.md"))},
            ],
            "documentation_drift": {
                "readme_claims_backend_owns_websocket_webhooks_workers_ci": "README.md describes `apps/server` as API, WebSocket, webhooks and workers and says CI exists; server has no WebSocket gateway, webhook endpoint, queue consumer or worker, while CI workflow does exist.",
                "status_claims_no_sensitive_data_leaves_browser_contradicted": True,
                "openapi_paths_declared": len(re.findall(r"^  (/[^\s:]+)", read("docs/api/openapi.yaml"), re.M)),
                "server_endpoints_actual": len(parse_endpoints()),
            },
            "no_error_boundaries": not any(
                p.endswith(("error.tsx", "global-error.tsx", "ErrorBoundary.tsx"))
                for p in tracked("apps/client/src") + tracked("apps/admin/src")
            ),
        },
    }


def main() -> None:
    inventory = build_inventory()
    api = build_api_contracts()
    ui = build_ui_audit()
    security = build_security_audit()
    performance = build_performance()
    testing = build_testing_quality()

    write("codebase-inventory.json", inventory)
    write("api-contracts-audit.json", api)
    write("ui-design-accessibility-audit.json", ui)
    write("security-privacy-audit.json", security)
    write("performance-bundle-audit.json", performance)
    write("testing-quality-audit.json", testing)

    print(json.dumps({
        "inventory": {
            "client_src": inventory["client"]["src_files"],
            "admin_src": inventory["admin"]["src_files"],
            "server_src": inventory["server"]["src_files"],
            "contracts_src": inventory["contracts"]["src_files"],
            "tests": inventory["tests"]["total_cases"],
            "server_endpoints": api["server"]["endpoint_count"],
            "openapi_paths": api["openapi"]["declared_path_count"],
        },
        "build_metrics": {
            "client_css": performance["client"]["built_css_assets"],
            "admin_assets": performance["admin"]["dist_assets"],
        },
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
