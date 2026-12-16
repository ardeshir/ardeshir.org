# Nexus POE · Phase 1 implementation plan

The site in `public/` publishes the twelve Nexus ADRs and the Phase 1 plan. Those
documents are design input. This folder turns them into work that Claude Code
can execute.

- [`nexus-poe.instructions.yaml`](nexus-poe.instructions.yaml) is the plan: 8
  milestones and 47 tasks. Each task names its owner role, the ADRs it implements,
  its dependencies, the files it produces and the shell commands that prove it is done.
- [`tools/validate_plan.py`](tools/validate_plan.py) checks the task graph
  (ids, dependencies, agents, milestone gates, no cycles).

Nothing in this folder is served by the Worker. Only `public/` is deployed.

## Milestones

| Id | Milestone | Weeks | Gate (summary) |
| --- | --- | --- | --- |
| P0 | Bootstrap | 0 | Repo, CI, compose stack, synthetic principals |
| M1 | Foundations | 1–2 | Control plane + two Level 2 data planes, audit chain, telemetry filter |
| M2 | Model layer | 3–4 | vLLM pool, Responses adapter, conformance suite green, evals v0 |
| M3 | Orchestration and approvals | 5–6 | Email reply goes propose → approve → execute → verify → audit |
| M4 | Connectors and memory | 7–8 | Mail, calendar, contacts, docs MCP servers; gated memory |
| M5 | Client portal | 7–10 | Principal signs in, configures and confirms their EA agent |
| M6 | Hardening | 9–10 | Red team, isolation, kill switch, restore drill |
| M7 | Design partner readiness | 11–13 | Phase 1 exit criteria checked with evidence |

M5 is new compared with the published plan. A principal logging in is the
trigger ADR-012 names for adding an identity provider, so M5.1 writes ADR-013
(Keycloak, proposed) before building the portal.

## Running it

The code lives in a separate repository (`config.target_repo`, default
`univrs/nexus-poe`), created by task P0.1.

```bash
python3 implementation/tools/validate_plan.py implementation/nexus-poe.instructions.yaml

# Claude Code, one milestone at a time
claude "Read implementation/nexus-poe.instructions.yaml in the ardeshir.org repo. \
Execute milestone P0 in dependency order, following execution_rules. \
Stop at the milestone gate and write the gate report."

# or claude-flow, matching the other Univrs task files
claude-flow swarm start --task implementation/nexus-poe.instructions.yaml
```

Every milestone ends in a `*.GATE` task that writes `docs/gates/<id>.md` and
stops for a human go-ahead.

## Decisions worth a second look before P0

- **Runtime.** The plan follows ADR-012: ECS on Fargate plus one GPU instance
  group in Phase 1, Kubernetes deferred. Switch `config.runtime` if Nexus should
  run on Kubernetes from day one.
- **Region.** `us-east-1` is a placeholder. Some principals will require an EU region.
- **Target repo name.** `univrs/nexus-poe` is a placeholder.
- **Out of scope here:** the marketing front-door rebuild of this site, billing,
  and the Phase 2 additions (Hetzner, Vault, OPA, NATS, Kubernetes, A2A).
