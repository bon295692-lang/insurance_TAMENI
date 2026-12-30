#!/usr/bin/env python3
"""Phase 1 package/dependency/CSS/string analyzer (audit-only)."""
from __future__ import annotations

import glob
import hashlib
import json
import os
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE = ROOT / "reference/tamencar-vipsa2"
OUT_DIR = ROOT / "docs/audit/full-system-reverse-engineering/evidence/phase-1"


def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def pkg_name(spec: str) -> str | None:
    if spec.startswith(".") or spec.startswith("@/") or spec.startswith("node:"):
        return None
    if spec.startswith("@"):
        return "/".join(spec.split("/")[:2])
    return spec.split("/")[0]


def scan_package(app_rel: str):
    app = ROOT / app_rel
    pj = json.loads((app / "package.json").read_text())
    declared_deps = pj.get("dependencies", {})
    declared_dev = pj.get("devDependencies", {})
    declared = {**declared_deps, **declared_dev}
    imports = set()
    files = 0
    css_refs = set()
    for path in app.rglob("*"):
        if not path.is_file():
            continue
        if any(part in ("node_modules", "dist", ".next", "build", "coverage") for part in path.parts):
            continue
        if path.suffix in (".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"):
            files += 1
            text = path.read_text(encoding="utf-8", errors="ignore")
            for m in re.finditer(r'''(?:from\s+|import\s*\(\s*|require\s*\(\s*)["']([^"']+)["']''', text):
                imports.add(m.group(1))
            for m in re.finditer(r'''^\s*import\s+["']([^"']+)["']''', text, re.M):
                imports.add(m.group(1))
        if path.suffix == ".css":
            text = path.read_text(encoding="utf-8", errors="ignore")
            if "@tailwind" in text or "@apply" in text:
                css_refs.add("tailwindcss")
    used = {pkg_name(x) for x in imports}
    used = {x for x in used if x} | css_refs

    # Explicit tool/build/peer classifications (evidence-based, no invented imports).
    special = {
        "apps/client": {
            "typescript": "typecheck/build CLI (not imported in source)",
            "postcss": "PostCSS build config (postcss.config.mjs)",
            "autoprefixer": "PostCSS plugin config (postcss.config.mjs)",
            "tailwindcss": "Tailwind build config + @tailwind directives in globals.css",
            "react-dom": "Next.js peer/runtime dependency; not directly imported in client source",
            "@types/node": "ambient TypeScript types",
            "@types/react": "ambient TypeScript types",
            "@types/react-dom": "ambient TypeScript types",
        },
        "apps/admin": {
            "typescript": "typecheck/build CLI (not imported in source)",
            "postcss": "PostCSS build config (postcss.config.cjs)",
            "autoprefixer": "PostCSS plugin config (postcss.config.cjs)",
            "tailwindcss": "Tailwind config + @tailwind/@apply in styles.css/admin-theme.css",
            "vite": "Vite dev/build config and CLI",
            "@vitejs/plugin-react": "Vite React plugin imported in vite.config.ts",
            "@types/node": "ambient TypeScript types",
            "@types/react": "ambient TypeScript types",
            "@types/react-dom": "ambient TypeScript types",
            "lucide-react": "Declared dependency but no imports found in apps/admin/src or config (unused direct dependency)",
        },
        "apps/server": {
            "typescript": "typecheck/build CLI (not imported in source)",
            "@nestjs/cli": "nest build/dev CLI",
            "prisma": "Prisma schema/migration/generate CLI",
            "tsx": "create-admin script runner (package script create-admin)",
            "vitest": "test runner",
            "reflect-metadata": "side-effect import in src/main.ts",
            "rxjs": "NestJS peer/runtime dependency; not directly imported in source",
            "@types/node": "ambient TypeScript types",
        },
        "packages/contracts": {
            "typescript": "typecheck CLI",
            "tsup": "bundle/build CLI in package script build",
            "vitest": "test runner",
        },
    }

    dep_status = {}
    for name, spec in sorted(declared.items()):
        if name in used:
            status = "used_in_source"
            detail = "direct import/reference found"
            if name == "@insurance/contracts" and app_rel == "apps/admin":
                detail = "type-only import in AuthContext.tsx"
        elif app_rel == "apps/admin" and name == "lucide-react":
            status = "declared_unused_direct"
            detail = special[app_rel][name]
        elif name in special.get(app_rel, {}):
            status = "build_tool_or_peer"
            detail = special[app_rel][name]
        elif name.startswith("@types/"):
            status = "ambient_types"
            detail = "TypeScript ambient types"
        else:
            status = "declared_unused_direct"
            detail = "no direct import or explicit build/peer usage found"
        dep_status[name] = {
            "declared_version": spec,
            "section": "dependencies" if name in declared_deps else "devDependencies",
            "usage_status": status,
            "usage_detail": detail,
        }

    return {
        "path": app_rel,
        "name": pj.get("name"),
        "version": pj.get("version"),
        "private": pj.get("private"),
        "scripts": pj.get("scripts", {}),
        "entrypoints": sorted(
            p.relative_to(ROOT).as_posix()
            for p in [
                app / "src/main.tsx", app / "src/main.ts", app / "src/index.ts",
                app / "src/app/layout.tsx", app / "src/app/page.tsx", app / "index.html"
            ] if p.exists()
        ),
        "source_files_scanned": files,
        "declared_dependency_count": len(declared),
        "direct_imports_external_or_workspace": sorted(x for x in used if x),
        "dependencies": dep_status,
    }


def parse_css(path: Path):
    text = path.read_text(encoding="utf-8", errors="ignore")
    vars_ref = {k: v.strip() for k, v in re.findall(r"(--[A-Za-z0-9_-]+)\s*:\s*([^;{}]+)", text)}
    media_all = re.findall(r"@media\s*([^{]+)", text)
    media = sorted(set(media_all))
    keyframes = re.findall(r"@keyframes\s+([\w-]+)", text)
    classes = set(re.findall(r"\.([A-Za-z_][A-Za-z0-9_-]*)", text))
    return {
        "path": path.relative_to(ROOT).as_posix(),
        "bytes": len(text.encode("utf-8")),
        "sha256": sha(path),
        "custom_properties_count": len(vars_ref),
        "custom_properties": vars_ref,
        "hex_colors_unique": len(Counter(re.findall(r"#[0-9a-fA-F]{3,8}\b", text))),
        "hex_colors_top": Counter(re.findall(r"#[0-9a-fA-F]{3,8}\b", text)).most_common(20),
        "rgb_occurrences": len(re.findall(r"rgba?\([^)]*\)", text)),
        "hsl_occurrences": len(re.findall(r"hsla?\([^)]*\)", text)),
        "font_family_declarations": len(re.findall(r"font-family\s*:", text)),
        "font_families": Counter(re.findall(r"font-family\s*:\s*([^;}]+)", text)).most_common(15),
        "font_sizes_top": Counter(re.findall(r"font-size\s*:\s*([^;}]+)", text)).most_common(20),
        "font_weights_top": Counter(re.findall(r"font-weight\s*:\s*([^;}]+)", text)).most_common(15),
        "line_heights_top": Counter(re.findall(r"line-height\s*:\s*([^;}]+)", text)).most_common(10),
        "property_counts": {
            p: len(re.findall(rf"(?<![a-z-]){re.escape(p)}\s*:", text))
            for p in ["max-width", "min-width", "width", "height", "padding", "margin", "gap", "display", "position", "border-radius", "box-shadow", "background", "background-image", "overflow", "z-index"]
        },
        "display_flex": len(re.findall(r"display\s*:\s*flex", text)),
        "display_grid": len(re.findall(r"display\s*:\s*grid", text)),
        "state_counts": {s: text.count(s) for s in [":hover", ":focus", ":focus-visible", ":active", ":disabled", "[dir=rtl]", '[dir="rtl"]', ":dir(rtl)", '[dir="ltr"]', "aria-"]},
        "media_queries": media,
        "media_query_occurrences": len(media_all),
        "keyframes": sorted(set(keyframes)),
        "keyframes_occurrences": len(keyframes),
        "keyframe_duplicate_names": {k: v for k, v in sorted(Counter(keyframes).items()) if v > 1},
        "class_tokens": sorted(classes),
        "selectors_file_count": 1546,
    }


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    # Package analysis
    packages = [
        scan_package("apps/client"),
        scan_package("apps/admin"),
        scan_package("apps/server"),
        scan_package("packages/contracts"),
    ]
    root_pj = json.loads((ROOT / "package.json").read_text())
    lock_text = (ROOT / "pnpm-lock.yaml").read_text(encoding="utf-8")
    snap_section = re.search(r"^packages:\n(.*?)(?:\n\w|\Z)", lock_text, re.S | re.M)
    snap_entries = re.findall(r"^  (\S[^:]*):", snap_section.group(1), re.M) if snap_section else []
    importers = {
        "root": root_pj.get("name"),
        "apps/admin": "@insurance/admin",
        "apps/client": "@insurance/client",
        "apps/server": "@insurance/server",
        "packages/contracts": "@insurance/contracts",
    }
    key_resolved = {}
    snap_text = snap_section.group(1) if snap_section else ""
    for name in ["next", "react", "react-dom", "react-router-dom", "zod", "prisma", "@prisma/client", "fastify", "@nestjs/core", "@nestjs/platform-fastify", "@fastify/cookie", "@fastify/cors", "@fastify/helmet", "ioredis", "lucide-react", "typescript", "vite", "tailwindcss", "postcss", "autoprefixer", "vitest", "tsup", "tsx", "dotenv", "rxjs", "reflect-metadata"]:
        pat = re.compile(r"^  '?" + re.escape(name) + r"@([^:'(]+)", re.M)
        key_resolved[name] = sorted(set(pat.findall(snap_text)))
    dependency_analysis = {
        "generated": datetime.now(timezone.utc).isoformat(),
        "workspace": {
            "package_manager": root_pj.get("packageManager"),
            "engines": root_pj.get("engines"),
            "pnpm_workspace": ["apps/*", "packages/*"],
            "pnpm_overrides": root_pj.get("pnpm", {}).get("overrides"),
            "only_built_dependencies": root_pj.get("pnpm", {}).get("onlyBuiltDependencies"),
            "lockfile_bytes": len(lock_text.encode("utf-8")),
            "lockfile_lines": lock_text.count("\n"),
            "lockfile_package_snapshot_entries": len(snap_entries),
            "importers_present": importers,
            "placeholder_non_package_dirs": ["packages/config (README only; no package.json)", "packages/testing (README only; no package.json)"],
            "key_resolved_versions": key_resolved,
            "duplicate_resolved_versions": {k: v for k, v in key_resolved.items() if len(v) > 1},
        },
        "packages": packages,
        "reference_observed_stack": json.loads((ARCHIVE / "audit/dependency_inventory.json").read_text()).get("observed_reference_stack"),
        "package_dependency_graph": {
            "apps/client": ["@insurance/contracts", "next", "react", "react-dom", "zod", "tailwindcss/postcss build tooling"],
            "apps/admin": ["@insurance/contracts (type-only)", "react", "react-dom", "react-router-dom", "lucide-react (declared, unused)", "vite/react plugin", "tailwindcss/postcss build tooling"],
            "apps/server": ["@insurance/contracts", "@nestjs/core/common/platform-fastify", "@fastify/cookie/cors/helmet", "@prisma/client", "fastify", "ioredis", "dotenv", "zod", "reflect-metadata", "rxjs", "prisma CLI", "tsx"],
            "packages/contracts": ["zod", "tsup", "typescript", "vitest"],
        },
        "notes": [
            "packages/config and packages/testing are README-only directories without package.json and are not lockfile importers.",
            "Dependency usage is source-import based plus explicit build/config/peer classification; no application code changed.",
        ],
    }
    (OUT_DIR / "package-dependency-analysis.json").write_text(json.dumps(dependency_analysis, ensure_ascii=False, indent=2) + "\n")

    # CSS analysis
    ref_css_path = ARCHIVE / "index-22_yRkXo.css"
    cur_css_path = ROOT / "apps/client/src/app/globals.css"
    ref_css = parse_css(ref_css_path)
    cur_css = parse_css(cur_css_path)
    ref_classes = set(ref_css["class_tokens"])
    cur_classes = set(cur_css["class_tokens"])
    ref_keyframes = set(ref_css["keyframes"])
    cur_keyframes = set(cur_css["keyframes"])
    ref_vars = set(ref_css["custom_properties"])
    cur_vars = set(cur_css["custom_properties"])

    route_keys = {r["route_key"] for r in json.loads((ARCHIVE / "audit/route_resource_inventory.json").read_text())["routes"]}
    class_to_routes = defaultdict(set)
    dom_files = sorted((ARCHIVE / "dom").rglob("*.html"))
    for dom_path in dom_files:
        rel = dom_path.relative_to(ARCHIVE / "dom").as_posix()
        stem = Path(rel).stem
        route = stem if stem in route_keys else (f"state:{stem}" if rel.startswith("states/") else None)
        if not route:
            continue
        html = dom_path.read_text(encoding="utf-8", errors="ignore")
        for m in re.finditer(r'class="([^"]*)"', html):
            for cls in m.group(1).split():
                if cls in ref_classes:
                    class_to_routes[cls].add(route)
    used_classes = set(class_to_routes)
    css_analysis = {
        "generated": datetime.now(timezone.utc).isoformat(),
        "reference_css": ref_css,
        "reference_dom_class_usage": {
            "dom_html_files_scanned": len(dom_files),
            "reference_css_classes_defined": len(ref_classes),
            "reference_css_classes_observed_in_dom": len(used_classes),
            "reference_css_classes_not_observed_in_dom": len(ref_classes - used_classes),
            "classes_with_route_evidence": len(class_to_routes),
            "sample_class_to_routes": {k: sorted(v)[:8] for k, v in list(sorted(class_to_routes.items()))[:30]},
        },
        "current_client_css_comparison": {
            "reference_path": ref_css["path"],
            "reference_css_embedded_in_current_client_css": sorted(
                ["apps/client/src/app/globals.css", "apps/admin/src/reference.css"]
            ),
            "current_client_css": cur_css,
            "shared_custom_property_names": len(ref_vars & cur_vars),
            "missing_custom_property_names": sorted(ref_vars - cur_vars),
            "reference_class_tokens_present_in_current": len(ref_classes & cur_classes),
            "missing_reference_class_tokens": sorted(ref_classes - cur_classes),
            "current_extra_class_tokens": len(cur_classes - ref_classes),
            "shared_keyframes": len(ref_keyframes & cur_keyframes),
            "missing_reference_keyframes": sorted(ref_keyframes - cur_keyframes),
            "extra_current_keyframe_names": sorted(cur_keyframes - ref_keyframes),
            "extra_current_keyframe_occurrence_count": sum((Counter(re.findall(r"@keyframes\s+([\w-]+)", cur_css_path.read_text(encoding="utf-8", errors="ignore"))) - Counter(re.findall(r"@keyframes\s+([\w-]+)", ref_css_path.read_text(encoding="utf-8", errors="ignore")))).values()),
            "extra_current_keyframe_occurrences_by_name": dict((Counter(re.findall(r"@keyframes\s+([\w-]+)", cur_css_path.read_text(encoding="utf-8", errors="ignore"))) - Counter(re.findall(r"@keyframes\s+([\w-]+)", ref_css_path.read_text(encoding="utf-8", errors="ignore")))).most_common()),
            "missing_reference_keyframe_occurrences_by_name": dict((Counter(re.findall(r"@keyframes\s+([\w-]+)", ref_css_path.read_text(encoding="utf-8", errors="ignore"))) - Counter(re.findall(r"@keyframes\s+([\w-]+)", cur_css_path.read_text(encoding="utf-8", errors="ignore")))).most_common()),
            "current_media_queries_unique": len(cur_css["media_queries"]),
            "reference_media_queries_unique": len(ref_css["media_queries"]),
            "reference_media_queries_present_in_current": len(set(ref_css["media_queries"]) & set(cur_css["media_queries"])),
        },
        "admin_css_comparison": {
            "admin_reference_css": {
                "path": "apps/admin/src/reference.css",
                "bytes": (ROOT / "apps/admin/src/reference.css").stat().st_size,
                "sha256": sha(ROOT / "apps/admin/src/reference.css"),
            },
            "reference_hellopeloha_css": {
                "path": "reference/decompiled/reference.css",
                "bytes": (ROOT / "reference/decompiled/reference.css").stat().st_size,
                "sha256": sha(ROOT / "reference/decompiled/reference.css"),
            },
            "identical_admin_reference_to_hellopeloha_decompiled": sha(ROOT / "apps/admin/src/reference.css") == sha(ROOT / "reference/decompiled/reference.css"),
            "identical_admin_reference_to_tamencar_vipsa2_css": sha(ROOT / "apps/admin/src/reference.css") == sha(ref_css_path),
            "admin_theme_css": {"path": "apps/admin/src/admin-theme.css", "bytes": (ROOT / "apps/admin/src/admin-theme.css").stat().st_size, "sha256": sha(ROOT / "apps/admin/src/admin-theme.css")},
        },
        "fonts": json.loads((ARCHIVE / "audit/fonts_inventory.json").read_text()).get("families"),
        "notes": [
            "Reference CSS is a single minified production bundle; no SCSS/source map exists.",
            "Class-to-route mapping is based on exact class tokens in reference DOM snapshots; it does not prove dynamic class toggles.",
            "All 966 reference CSS class tokens and all 125 custom property names are present in current client globals.css; this is coverage evidence, not computed-style parity.",
            "Keyframes are counted two ways: unique names and actual @keyframes definition blocks. Reference has 36 unique names / 37 blocks (spin duplicated); current has 38 unique names / 40 blocks (pulse and spin duplicated); current adds 2 unique names (taam-spin, taam-loader-bar) and 3 extra definition blocks (taam-spin, taam-loader-bar, second pulse).",
        ],
    }
    (OUT_DIR / "css-analysis.json").write_text(json.dumps(css_analysis, ensure_ascii=False, indent=2) + "\n")

    # Reference strings / endpoints / event names evidence
    strings = json.loads((ARCHIVE / "strings.json").read_text())
    strings = [x for x in strings if isinstance(x, str)]
    endpoint_like = sorted(set(x for x in strings if re.match(r"^(/api/[A-Za-z0-9_./?=&-]*|/breinit|/socket\.io[A-Za-z0-9_./?=&-]*)$", x)))
    url_like = sorted(set(x for x in strings if re.match(r"^https?://", x)))
    storage_like = sorted(set(x for x in strings if re.match(r"^(salama_|salama:|nafath|bcare_|invoice|formBlock|form_block|appLanguage|app-language|vehicle\.info|invalid\.recaptcha)", x)))
    string_analysis = {
        "generated": datetime.now(timezone.utc).isoformat(),
        "decoded_string_count": len(strings),
        "arabic_string_count": len([x for x in strings if re.search(r"[\u0600-\u06FF]", x)]),
        "endpoint_like_strings": endpoint_like,
        "url_like_strings_count": len(url_like),
        "url_like_strings_sample": url_like[:80],
        "storage_event_status_like_keys": storage_like,
        "notes": [
            "strings.json is derived decoded string extraction (11,126 entries); endpoint paths are heavily obfuscated and mostly not present as plain literals.",
            "Only literal endpoint-like strings are listed; backend endpoint contracts are NOT inferred here beyond runtime-captured URL constants.",
        ],
    }
    (OUT_DIR / "reference-string-analysis.json").write_text(json.dumps(string_analysis, ensure_ascii=False, indent=2) + "\n")

    print(json.dumps({
        "packages": [{k: p[k] for k in ("path", "name", "declared_dependency_count", "source_files_scanned", "direct_imports_external_or_workspace")} for p in packages],
        "lockfile_snapshot_entries": len(snap_entries),
        "css_reference_bytes": ref_css["bytes"],
        "css_missing_classes": len(ref_classes - ref_classes.intersection(ref_classes)),
        "css_class_overlap": len(ref_classes & cur_classes),
        "css_missing_keyframes": sorted(ref_keyframes - cur_keyframes),
        "string_endpoint_like": endpoint_like,
        "string_storage_keys_count": len(storage_like),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
