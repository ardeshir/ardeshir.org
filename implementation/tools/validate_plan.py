#!/usr/bin/env python3
"""Validate an instructions.yaml task graph: unique ids, known deps/milestones/agents, no cycles.

Usage: python3 implementation/tools/validate_plan.py implementation/nexus-poe.instructions.yaml
"""
import sys

import yaml


def main(path: str) -> int:
    plan = yaml.safe_load(open(path, encoding="utf-8"))
    tasks = plan["tasks"]
    agents = set(plan["agents"])
    milestones = [m["id"] for m in plan["milestones"]]
    errors: list[str] = []

    ids = [t["id"] for t in tasks]
    dupes = {i for i in ids if ids.count(i) > 1}
    if dupes:
        errors.append(f"duplicate ids: {sorted(dupes)}")
    known = set(ids)

    for t in tasks:
        for field in ("id", "milestone", "agent", "name", "depends_on", "instructions", "acceptance"):
            if field not in t:
                errors.append(f"{t.get('id', '?')}: missing {field}")
        if t.get("agent") not in agents:
            errors.append(f"{t['id']}: unknown agent {t.get('agent')}")
        if t.get("milestone") not in milestones:
            errors.append(f"{t['id']}: unknown milestone {t.get('milestone')}")
        for d in t.get("depends_on", []):
            if d not in known:
                errors.append(f"{t['id']}: unknown dependency {d}")
        if not t.get("acceptance"):
            errors.append(f"{t['id']}: no acceptance checks")

    # Every milestone has at least one gate task (id ending in GATE).
    for m in milestones:
        if not any(t["milestone"] == m and t["id"].endswith("GATE") for t in tasks):
            errors.append(f"milestone {m} has no gate task")

    # Trigger-gated milestones must state their trigger.
    for m in plan["milestones"]:
        if m.get("track") == "hardening" and m["id"] == "H5" and not m.get("trigger"):
            errors.append("H5 must state its trigger")

    # Cycle check (DFS).
    deps = {t["id"]: t.get("depends_on", []) for t in tasks}
    state: dict[str, int] = {}

    def visit(n: str, stack: list[str]) -> None:
        if state.get(n) == 1:
            errors.append("cycle: " + " -> ".join(stack + [n]))
            return
        if state.get(n) == 2:
            return
        state[n] = 1
        for d in deps.get(n, []):
            visit(d, stack + [n])
        state[n] = 2

    for n in deps:
        visit(n, [])

    if errors:
        print("\n".join(errors))
        return 1
    print(f"ok: {len(tasks)} tasks, {len(milestones)} milestones, graph is acyclic")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
