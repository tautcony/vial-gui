#!/usr/bin/env python3
"""Validate the React migration matrix table."""

from __future__ import annotations

import sys
from pathlib import Path


REQUIRED_HEADERS = [
    "ID",
    "Domain",
    "Source",
    "Symbol",
    "Behavior",
    "Data/Protocol",
    "React Target",
    "Test",
    "Status",
    "Notes",
]
VALID_STATUSES = {"pending", "in_progress", "ported", "tested", "blocked"}
INCOMPLETE_STATUSES = {"pending", "in_progress", "ported"}


def parse_rows(path: Path) -> tuple[list[str], list[dict[str, str]]]:
    lines = path.read_text(encoding="utf-8").splitlines()
    table_lines = [line.strip() for line in lines if line.strip().startswith("|")]
    if len(table_lines) < 2:
        raise ValueError("no markdown table found")

    headers = [cell.strip() for cell in table_lines[0].strip("|").split("|")]
    rows: list[dict[str, str]] = []
    for line in table_lines[2:]:
        cells = [cell.strip() for cell in line.strip("|").split("|")]
        if len(cells) != len(headers):
            raise ValueError(f"row has {len(cells)} cells but expected {len(headers)}: {line}")
        rows.append(dict(zip(headers, cells)))
    return headers, rows


def main(argv: list[str]) -> int:
    path = Path(argv[1]) if len(argv) > 1 else Path("docs/react-migration/migration-matrix.md")
    if not path.exists():
        print(f"missing matrix: {path}", file=sys.stderr)
        return 2

    errors: list[str] = []
    headers, rows = parse_rows(path)
    if headers != REQUIRED_HEADERS:
        errors.append(f"headers mismatch: expected {REQUIRED_HEADERS}, got {headers}")

    seen_ids: set[str] = set()
    incomplete = 0
    for idx, row in enumerate(rows, start=1):
        row_id = row.get("ID", "")
        if not row_id:
            errors.append(f"row {idx}: missing ID")
        elif row_id in seen_ids:
            errors.append(f"row {idx}: duplicate ID {row_id}")
        seen_ids.add(row_id)

        for header in REQUIRED_HEADERS[:-1]:
            if not row.get(header):
                errors.append(f"{row_id or idx}: missing {header}")

        status = row.get("Status", "")
        if status not in VALID_STATUSES:
            errors.append(f"{row_id or idx}: invalid status {status!r}")
        if status in INCOMPLETE_STATUSES:
            incomplete += 1

        if status == "tested" and not row.get("Test"):
            errors.append(f"{row_id or idx}: tested row needs a test reference")
        if status == "blocked" and not row.get("Notes"):
            errors.append(f"{row_id or idx}: blocked row needs notes")

    if errors:
        print("matrix validation failed:")
        for error in errors:
            print(f"- {error}")
        return 1

    print(f"matrix validation passed: {len(rows)} rows, {incomplete} incomplete")
    return 0 if incomplete == 0 else 3


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
