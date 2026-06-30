#!/usr/bin/env python3
"""Create a first-pass PyQt/Vial migration inventory."""

from __future__ import annotations

import ast
import json
import re
import sys
from pathlib import Path


ROOT = Path.cwd()
SOURCE_ROOT = ROOT / "src" / "main" / "python"
OUT = ROOT / "docs" / "react-migration" / "feature-inventory.json"

PYQT_RE = re.compile(r"\b(PyQt5|Q[A-Z][A-Za-z0-9_]*|pyqtSignal|connect\()")


def domain_for(path: Path) -> str:
    rel = path.as_posix()
    if "/editor/" in rel:
        return "editor"
    if "/protocol/" in rel:
        return "protocol"
    if "/widgets/" in rel:
        return "widgets"
    if "/macro/" in rel:
        return "macro"
    if "/keycodes/" in rel:
        return "keycodes"
    if "/keymap/" in rel:
        return "keymap"
    if "/autorefresh/" in rel:
        return "autorefresh"
    if rel.endswith(("main.py", "webmain.py", "main_window.py")):
        return "application-shell"
    return "shared"


def summarize_file(path: Path) -> dict:
    text = path.read_text(encoding="utf-8", errors="replace")
    tree = ast.parse(text, filename=str(path))
    classes: list[str] = []
    functions: list[str] = []
    methods: list[str] = []

    for node in ast.iter_child_nodes(tree):
        if isinstance(node, ast.ClassDef):
            classes.append(node.name)
            for child in node.body:
                if isinstance(child, ast.FunctionDef):
                    methods.append(f"{node.name}.{child.name}")
        elif isinstance(node, ast.FunctionDef):
            functions.append(node.name)

    return {
        "path": path.relative_to(ROOT).as_posix(),
        "domain": domain_for(path.relative_to(ROOT)),
        "classes": classes,
        "functions": functions,
        "methods": methods,
        "uses_pyqt": bool(PYQT_RE.search(text)),
        "line_count": text.count("\n") + 1,
    }


def main() -> int:
    if not SOURCE_ROOT.exists():
        print(f"missing source root: {SOURCE_ROOT}", file=sys.stderr)
        return 2

    files = sorted(SOURCE_ROOT.rglob("*.py"))
    inventory = {
        "repo": ROOT.name,
        "source_root": SOURCE_ROOT.relative_to(ROOT).as_posix(),
        "files": [summarize_file(path) for path in files],
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(inventory, indent=2, sort_keys=True), encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} with {len(files)} files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
