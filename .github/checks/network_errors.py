"""Fail when an HTTP request, or reading its JSON reply, can crash a program.

    python .github/checks/network_errors.py [folder]

Each project shows its own error type (EdgarError, BlsError, SecError, PriceError)
as one readable line. A requests exception is none of those, so it must be caught
where the request is made and where the reply's .json() is read.

Not covered: json.loads() on downloaded text. It looks the same as reading a local
file, so flagging it would raise false alarms. Cover that with a test.

Exempt a line, with a person's approval, by ending it:
    # network-ok: <reason>, until YYYY-MM-DD, approved by <name>
"""

from __future__ import annotations

import ast
import re
import sys
from datetime import date
from pathlib import Path

METHODS = {"get", "post", "put", "patch", "delete", "head", "request"}
CLIENT = re.compile(r"(^|[._])(requests|http|session)$")
CATCHES = {"RequestException", "Exception"}
EXEMPT = re.compile(r"# network-ok: .+, until (\d{4}-\d{2}-\d{2}), approved by \S+")


def is_request(node: ast.AST) -> bool:
    if not (isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute)):
        return False
    if node.func.attr == "raise_for_status":
        return True
    return node.func.attr in METHODS and bool(CLIENT.search(ast.unparse(node.func.value)))


def reads_reply(node: ast.AST) -> bool:
    return (isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute)
            and node.func.attr == "json" and not node.args)


def imports_requests(tree: ast.AST) -> bool:
    """Only files that use requests have replies; other libraries have a .json() too."""
    return any(
        (isinstance(node, ast.Import) and any(name.name == "requests" for name in node.names))
        or (isinstance(node, ast.ImportFrom) and node.module == "requests")
        for node in ast.walk(tree)
    )


def catches_requests(handler: ast.ExceptHandler) -> bool:
    kinds = handler.type.elts if isinstance(handler.type, ast.Tuple) else [handler.type]
    return any(kind is None or ast.unparse(kind).split(".")[-1] in CATCHES for kind in kinds)


def unguarded(node: ast.AST, replies: bool, guarded: bool = False):
    if not guarded and is_request(node):
        yield node.lineno, "a failed request"
    if not guarded and replies and reads_reply(node):
        yield node.lineno, "a reply that is not JSON"
    if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda)):
        guarded = False     # runs later, outside any try around the definition
    if isinstance(node, ast.Try):
        inside = guarded or any(catches_requests(handler) for handler in node.handlers)
        for child in node.body:
            yield from unguarded(child, replies, inside)
        for child in [*node.handlers, *node.orelse, *node.finalbody]:
            yield from unguarded(child, replies, guarded)
        return
    for child in ast.iter_child_nodes(node):
        yield from unguarded(child, replies, guarded)


def exempt(line: str) -> bool:
    found = EXEMPT.search(line)
    return bool(found) and date.fromisoformat(found[1]) >= date.today()


def main() -> int:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[2])
    problems = files = 0
    for path in sorted(root.rglob("*.py")):
        parts = path.relative_to(root).parts
        if "tests" in parts or any(part.startswith(".") for part in parts):
            continue
        files += 1
        text = path.read_text()
        tree = ast.parse(text)
        for number, cause in sorted(set(unguarded(tree, imports_requests(tree)))):
            if exempt(text.splitlines()[number - 1]):
                continue
            problems += 1
            print(f"{path.relative_to(root)}:{number}: {cause} here crashes the program. Put it in a try with "
                  "`except requests.RequestException` and raise the project's own error "
                  "(copy `_get` in insider-radar/insider_radar/sec.py).")
    print(f"{files} files checked, {problems} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    raise SystemExit(main())
