# Nexus private agent infrastructure
Twelve architecture decisions and a 13-week Phase 1 plan for a private, multi-principal agent operating environment, with a named human operator as its trust and accountability layer.
The model proposes. The execution layer authorizes.
Phase 1 ships on one cloud with a lean stack, read-heavy work and two or three design partners, while keeping the path to the federated target open.
Status: Proposed · Version 0.1 · December 2026
**Trust layer** Principal and senior operator: instruct, review, approve
**Agent gateway** Identity, tenant routing, policy enforcement
**Orchestration** Agents SDK, Temporal workflows, MCP connectors
**Governance** Risk classes, approvals, hash-chained audit, budgets
**Agent fleet** Triage, briefings, research, drafting, scheduling
**Memory** Five types, gated promotion, provenance
**Model gateway** Responses-compatible adapter, tiered routing
AWS · reference
Hetzner · second
GCP · on demand
Azure · on demand
[Summary](#summary) [001 Platform](#adr-001) [002 Isolation](#adr-002) [003 Planes](#adr-003) [004 Models](#adr-004) [005 SDK](#adr-005) [006 Temporal](#adr-006) [007 MCP](#adr-007) [008 Authorization](#adr-008) [009 Memory](#adr-009) [010 GPUs](#adr-010) [011 Cloud](#adr-011) [012 Stack](#adr-012) [Phase 1 plan](#phase-1)
## Summary
We are not building an AI executive assistant. We are building a **private, multi-principal agent operating environment**, with a named human operator as its trust and accountability layer. The service sells discretion, continuity, execution and accountability. The technology exists to make those promises true and provable.
One rule governs every decision below: **the model proposes, the execution layer authorizes.** No model output reaches the outside world (an email, a booking, a payment, a calendar change) without passing an explicit, logged authorization step.
The long-term target is a federated, multi-cloud Nexus platform. Phase 1 deliberately does far less: one cloud, a lean stack, read-heavy workloads, and two or three design partners. Every Phase 1 choice keeps the path to the target open without paying for it up front.
### Decisions at a glance
| ADR | Decision | Phase 1 posture |
| --- | --- | --- |
| 001 | Nexus is the platform; the operator service is its first vertical | Build once, deploy as a “Principal Operating Environment” |
| 002 | Three isolation levels, hybrid by default | Level 2 for data, shared compute |
| 003 | Control plane and data plane are separate | Separate from day one, even on one cloud |
| 004 | Open-weight-first models, premium fallback by opt-in | Opt-in written into the contract |
| 005 | Agents SDK on a Responses-compatible adapter | Conformance suite before any agent |
| 006 | Temporal for durable workflows | Day one |
| 007 | MCP as the connector fabric, approval-shaped tools | Read tools first, write tools as proposals |
| 008 | Every consequential action follows one authorization lifecycle | Policy module in code |
| 009 | Five memory types with gated promotion | Episodic and semantic first |
| 010 | Shared GPU pools; dedicated only when a contract pays for it | One shared pool |
| 011 | AWS reference, Hetzner second, GCP and Azure deferred | AWS only, Hetzner-ready |
| 012 | Lean Phase 1 stack with explicit triggers for each addition | Keycloak, Vault, OPA, NATS, A2A deferred |
### Foundational requirements
1. **Private by default.** Each principal has an isolated identity, memory, data plane and execution context.
2. **Model independence.** Models can be replaced without rewriting agents or workflows.
3. **Human accountability.** The operator is the approval authority for consequential actions.
4. **Distributed resilience.** Cloud providers are infrastructure, not separate products. Losing one must not end the service.
5. **Verifiable execution.** Every consequential action has an identity, an authorization, an audit record and recoverable state.
---
## ADR-001: Nexus is the platform; the operator service is its first vertical
**Status:** Proposed
**Context.** Nexus is intended as a general, distributed agent platform. The private operator service for ultra-high-net-worth (UHNW) principals is the first commercial use. There is a risk of either building a one-off service that cannot generalize, or building a general platform that never ships a service.
**Decision.** Nexus is the platform; the service is a **deployment profile** of it called the *Principal Operating Environment* (POE). A POE is a bundle of: one principal’s data plane, their agent configuration, their connectors, their policy set and their memory. Nexus provides everything shared: the gateway, orchestration runtime, model gateway, governance and observability. Features enter Nexus only when a real POE needs them.
**Alternatives considered.** - *Build the service as a standalone application.* Fastest start, but every later vertical becomes a rewrite. - *Build Nexus as a general platform first.* Clean, but delays learning from real principals by months.
**Consequences.** The service drives the roadmap; the platform absorbs what proves reusable. Each design partner’s request log becomes the specification for the platform. The cost is discipline: shared code must stay free of principal-specific logic, which lives only in configuration and policy.
---
## ADR-002: Deployment and isolation model (three levels)
**Status:** Proposed
**Context.** UHNW principals expect that their data is never mixed with anyone else’s, and some will ask for proof. Full physical isolation for every principal is expensive, especially GPUs. The model must offer a credible default and a clear upgrade path.
**Decision.** Three isolation levels, selectable per principal:
| Level | Name | What is isolated | What is shared |
| --- | --- | --- | --- |
| 1 | Pooled | Logical: separate schema, encryption key, namespace and memory store per principal | Database cluster, compute, GPU pool, control plane |
| 2 | Dedicated data plane (default) | Own database instance, own storage bucket, own KMS key, own connector credentials, own worker processes | Control plane, GPU inference pool (stateless) |
| 3 | Dedicated stack | Separate cloud account or bare-metal host, own inference, own control-plane instance | Nothing at runtime; only code and release pipeline |
Level 2 is the default for every paying principal. Level 1 is for internal testing and demos. Level 3 is a contract option.
**Alternatives considered.** - *Level 3 for everyone.* Strongest story, but cost and operational load scale linearly with principals from day one. - *Level 1 for everyone.* Cheapest, but a single access-control bug exposes every principal, and it is hard to explain to a family office’s advisors.
**Consequences.** Inference is the only shared runtime in the default level, so it must be stateless: no prompt caching across principals, no request logging inside the inference tier, and per-request tenant tags verified at the gateway. Moving a principal from Level 2 to Level 3 must be a redeployment, not a migration project, so the data plane is defined entirely in Terraform modules parameterized by principal.
---
## ADR-003: Separate the control plane from the data plane
**Status:** Proposed
**Context.** Operators, deployment tooling and monitoring need a global view. Principal data must not flow into that global view.
**Decision.** - **Control plane** (one per environment): principal registry, deployment state, policy definitions, release pipeline, operator console, aggregated *metadata-only* telemetry, and the audit index. - **Data plane** (one per principal at Level 2 and 3): memory, documents, connector tokens, workflow payloads, agent execution and full-content audit records. - The control plane may hold identifiers, timestamps, action types, risk classes and approval decisions. It may not hold message content, documents or memory. - Telemetry crossing from data plane to control plane is filtered at the OpenTelemetry collector inside the data plane; content attributes are dropped there, not downstream.
**Alternatives considered.** - *Single shared plane with row-level security.* Simpler, but one query bug or one log line can leak content. - *Fully independent stacks with no shared control plane.* Maximum isolation, but every upgrade becomes N manual upgrades.
**Consequences.** Two sets of credentials and network boundaries from day one, even in Phase 1. Debugging a principal’s issue means working inside that principal’s data plane, with an audited break-glass role. That friction is intentional and is part of the product’s discretion promise.
---
## ADR-004: Open-weight-first model strategy with opt-in premium fallback
**Status:** Proposed
**Context.** Open-weight models now handle triage, classification, extraction, summarization and scheduling well. The weakest area is drafting in a principal’s own voice, where clients notice small quality gaps. Sending principal data to hosted frontier APIs undermines the privacy promise unless the principal has explicitly agreed.
**Decision.** Route each task class to a model tier:
| Tier | Model class | Typical tasks | Where it runs |
| --- | --- | --- | --- |
| 1 | Small open-weight | Classification, routing, extraction, redaction | Shared GPU pool |
| 2 | Mid-size open-weight | Summaries, briefings, scheduling reasoning | Shared GPU pool |
| 3 | Large open-weight | Research synthesis, drafting, multi-step planning | Shared or dedicated GPU pool |
| 4 | Hosted premium model | Voice-sensitive drafting, hard reasoning, on request | External API with zero-retention terms |
- Tier 4 is **off by default**. It is enabled per principal and per task class only through a signed opt-in clause in the service agreement, not just a setting.
- When Tier 4 is enabled, payloads pass through a Tier 1 redaction step first, and the call is logged as a distinct audit event.
- Model choice for Tiers 1–3 is decided by evals, not reputation. Candidate families include current open-weight models with reliable tool calling; any model must pass the conformance suite (ADR-005) and the UHNW eval suite before routing traffic.
- The **UHNW eval suite** is built in the first month: inbox triage accuracy, extraction precision, draft quality against the principal’s past writing (scored by the operator), refusal and escalation behavior, and prompt-injection resistance.
**Alternatives considered.** - *Hosted frontier models only.* Best raw quality, but breaks the privacy story and creates vendor dependence. - *Open weights only, no fallback.* Purest story, but risks losing clients on visible drafting quality.
**Consequences.** The model gateway must support per-principal, per-task routing policy and record which tier served each request. Quality gaps are measured, not argued about. If the eval suite shows Tier 3 is good enough for drafting, Tier 4 usage falls naturally.
---
## ADR-005: OpenAI Agents SDK on a Responses-compatible adapter, gated by a conformance suite
**Status:** Proposed
**Context.** OpenAI’s Responses API semantics and the Agents SDK are becoming common conventions for tool calling, structured output and agent loops. Open-weight serving engines such as vLLM expose OpenAI-compatible endpoints, but “compatible” is not “equivalent”: tool-call formats, parallel tool calls, streaming events, structured-output enforcement and reasoning fields vary by engine version and by model.
**Decision.** - Use the **OpenAI Agents SDK** (Python) for agent loops, handoffs, guardrails, sessions and human-in-the-loop hooks. - Put a thin **Responses-compatible adapter** inside the model gateway. Agents speak one contract; the adapter normalizes each backend’s quirks (tool-call parsing, JSON-schema enforcement, streaming events). - Keep all agent state (sessions, conversations, memory, workflow history) inside Nexus. **No dependency on hosted agent state.** - Build a **conformance suite before building agents.** It runs against every model and engine combination and checks: single and parallel tool calls, strict JSON-schema output, streaming event order, long-context recall, refusal formatting, and error handling. A model and engine pair that fails is not routable.
**Alternatives considered.** - *Framework-agnostic custom agent loop.* Full control, but reinvents tracing, guardrails and handoffs. - *Other agent frameworks (graph-based or role-based).* Viable, but further from the OpenAI conventions chosen as the northbound interface. - *Trust the compatibility claims.* Fast, but failures appear in production as silent tool-call errors.
**Consequences.** Swapping a model is a gateway configuration change plus a green conformance run. The adapter is owned code that must track engine upgrades; the conformance suite runs in CI on every engine or model change.
---
## ADR-006: Temporal for durable workflows
**Status:** Proposed
**Context.** Executive work is long-running: a follow-up due in nine days, an approval that waits overnight, a booking that needs three retries. Agent loops alone are not durable; a process restart loses the state.
**Decision.** Use **Temporal** for anything that outlives one request: approvals, follow-ups, scheduled briefings, multi-step bookings, retries with backoff. Agents run as Temporal activities; human approval is a Temporal signal. Workflow payloads are encrypted with a per-principal key through a Temporal payload codec, so the Temporal server only sees ciphertext.
Phase 1 runs a self-hosted Temporal server on Postgres. A managed Temporal service is an acceptable fallback if operations load becomes a problem, because payload encryption keeps content under Nexus keys either way.
**Alternatives considered.** - *Cron plus database flags.* Simple at first, brittle after the tenth workflow type. - *Queue-based choreography (for example NATS or SQS).* Good for events, poor for long waits with human steps. - *Cloud-native step functions.* Ties workflows to one cloud, contrary to ADR-011.
**Consequences.** Workflow code must be deterministic, which shapes how agent calls are wrapped. In return, every consequential action has replayable history, which directly serves the verifiable-execution requirement.
---
## ADR-007: MCP as the connector fabric, with approval-shaped tools
**Status:** Proposed
**Context.** Agents need email, calendar, contacts, documents, travel and private services. Each integration is a security boundary. The Model Context Protocol (MCP) gives one standard interface for tools.
**Decision.** - Every connector is an **MCP server** running inside the principal’s data plane, holding that principal’s credentials only. - **Read tools** (search mail, list events, fetch document) execute directly, within scope limits. - **Write tools are approval-shaped.** They never perform the action. They return a *proposed action*: `draft_email` not `send_email`, `propose_booking` not `book`. The actual execution happens only through the authorization lifecycle (ADR-008), by a separate executor that holds write credentials. - Tool descriptions and tool outputs are treated as untrusted input. Content fetched from email or the web cannot add tools, change policy or trigger writes.
**Alternatives considered.** - *Direct API integrations inside agent code.* Faster for one connector, unmanageable for twenty. - *Third-party integration platforms.* Broad coverage, but principal credentials and data leave the data plane.
**Consequences.** Agents structurally cannot send, pay or book on their own; the worst a compromised prompt can do is propose. Connector development is slower because every write path needs a proposal type and an executor. That cost is the product.
---
## ADR-008: The action authorization lifecycle
**Status:** Proposed
**Context.** “Human in the loop” must be precise, or it becomes either a rubber stamp or a bottleneck.
**Decision.** Every consequential action follows one lifecycle, implemented as a Temporal workflow:
1. **Propose.** An agent emits a typed proposal (action, target, payload, rationale, sources).
2. **Classify.** The policy module assigns a risk class.
3. **Check policy.** Hard rules apply first (blocked recipients, spending caps, quiet hours, never-contact lists).
4. **Approve.** The operator approves, edits or rejects according to the risk class. Some classes also require the principal.
5. **Execute.** A separate executor performs the action with an idempotency key.
6. **Verify.** The result is checked (message sent, booking confirmed) and reconciled.
7. **Record.** An append-only, hash-chained audit entry links proposal, approver, policy version, model tier and result.
| Risk class | Examples | Approval |
| --- | --- | --- |
| R0 Internal | Summaries, notes, memory candidates | None; logged |
| R1 Reversible, private | Calendar holds, internal reminders | Operator, may be batched |
| R2 Outbound | Emails, messages, booking requests | Operator, per item |
| R3 Financial or irreversible | Payments, contract signatures, cancellations with penalties | Operator and principal; never automated |
The service performs operational tasks only. It does not give investment, legal or tax advice, and R3 actions are prepared for a human to execute where possible.
**Alternatives considered.** - *Approve everything.* Safe, but the operator drowns and the value disappears. - *Approve nothing below a confidence threshold.* Model confidence is not calibrated enough to bet a principal’s reputation on.
**Consequences.** The policy module is the most important code in the system and gets the most tests. Batching R1 approvals and pre-approved templates for routine R2 messages are how throughput grows without lowering the bar. A global and per-principal **kill switch** halts all execution while leaving reads working.
---
## ADR-009: Memory types and promotion gating
**Status:** Proposed
**Context.** Continuity is a core promise: the system must remember preferences, people and history. Unchecked memory is also the fastest way to store something false, sensitive or injected.
**Decision.** Five memory types, all stored in the principal’s data plane (Postgres with pgvector):
| Type | Holds | Lifetime |
| --- | --- | --- |
| Working | Current task context | Ends with the workflow |
| Episodic | What happened: requests, actions, outcomes | Retained by policy, searchable |
| Semantic | Durable facts and preferences (“prefers aisle seats”, “assistant at the family office is…”) | Until revised or forgotten |
| Procedural | Playbooks: how this principal wants things done | Versioned, operator-edited |
| Documents | Source files with provenance | Per retention policy |
**Promotion gating.** Nothing enters semantic or procedural memory directly from a model. - Agents write *candidate* memories with source links and a confidence score. - Low-sensitivity candidates with a trusted source (the principal’s own words) are promoted automatically after a delay and can be reverted. - Sensitive categories (health, family, finances, security details, third parties) always require operator review. - Candidates sourced from inbound external content (emails, web pages) are never auto-promoted. - Every memory keeps provenance, and the principal can request a full export or deletion.
**Alternatives considered.** - *Store everything; let retrieval sort it out.* Accumulates errors and injected instructions. - *Manual memory only.* Safe, but defeats the continuity promise.
**Consequences.** A review queue for memory alongside the action queue. Memory quality becomes measurable (promotion rate, reversions), and the principal’s “forget this” right is a straightforward delete, not an archaeology project.
---
## ADR-010: Shared GPU pools by default, dedicated pools by contract
**Status:** Proposed
**Context.** One dedicated data-center GPU costs on the order of $1.5k–2.5k per month. A per-principal GPU at the default isolation level would dominate unit economics, and most principals generate bursty, light load.
**Decision.** - **Shared inference pool** for Levels 1 and 2. Stateless serving, no cross-request prompt caching between principals, no content logging in the inference tier, per-request tenant tags. - **Dedicated pool** only for Level 3 or when a contract explicitly pays for it. - Autoscaling within the shared pool; queue priority by risk class and operator-facing latency. - Track GPU cost per principal from day one through gateway metering, so the decision to dedicate is based on data.
**Alternatives considered.** - *Dedicated GPU per principal.* Clean isolation story, but uneconomic at small scale. - *Hosted inference providers for open-weight models.* Cheap and elastic, but data leaves Nexus infrastructure; acceptable only under the same opt-in rules as Tier 4.
**Consequences.** The isolation story at Level 2 rests on stateless inference, which must be configured and tested (cache isolation, log suppression). Capacity planning is a shared-pool problem, simpler than N small pools.
---
## ADR-011: First cloud is AWS, Hetzner second, GCP and Azure deferred
**Status:** Proposed
**Context.** The long-term design is federated across AWS, GCP, Azure and Hetzner, each with a defined role. Running four clouds in Phase 1 multiplies operational work without serving any principal.
**Decision.** - **AWS is the reference deployment** for Phase 1, provisioned entirely with Terraform. - **Hetzner is the planned second target** (cost-efficient dedicated compute and GPUs). Phase 1 avoids AWS-only services in the data path so the same modules can target Hetzner: containers, Postgres, Temporal, vLLM and object storage with an S3-compatible API. - **GCP and Azure wait** until a principal requires one. A Microsoft 365-heavy family office is the most likely trigger for Azure. - AWS-managed services are acceptable at the edges (KMS, Secrets Manager, load balancers) behind small interfaces that can be swapped.
**Alternatives considered.** - *Multi-cloud from day one.* Matches the vision, but quadruples the operational surface before revenue. - *Hetzner first.* Lowest cost, but thinner managed services and weaker compliance paperwork for early clients.
**Consequences.** The “survive the loss of a provider” requirement is met in Phase 1 by tested backups and a documented restore to a second target, not by live multi-cloud. A restore drill to Hetzner is a Phase 2 entry criterion.
---
## ADR-012: Lean Phase 1 stack with explicit triggers for additions
**Status:** Proposed
**Context.** The full target stack (Kubernetes, Temporal, Keycloak, Vault, OPA, NATS, LiteLLM, A2A) is too much for a very small team to run while serving the first principals. None of it is what a principal pays for.
**Decision.**
**Day one**
| Component | Role |
| --- | --- |
| OpenAI Agents SDK | Agent loops, handoffs, guardrails |
| FastAPI | Agent gateway, operator console API |
| vLLM | Open-weight inference |
| Responses adapter (owned) | Model gateway contract; LiteLLM optional behind it |
| Postgres + pgvector | Data plane store, memory, audit |
| Temporal | Durable workflows and approvals |
| MCP servers | Connectors |
| OpenTelemetry | Traces, metrics, filtered at the data plane |
| Policy module in code | Risk classes, hard rules, tested like core logic |
| Cloud KMS and secrets manager | Keys and connector credentials |
| Terraform + containers | Infrastructure as code, portable runtime |
**Add when a real need forces it**
| Component | Trigger |
| --- | --- |
| Keycloak (or similar IdP) | More than one operator, or a principal’s staff need logins |
| Vault | Second cloud target, or dynamic credentials required |
| OPA | Policy rules outgrow code, or a client wants auditable policy-as-data |
| NATS | Event fan-out across services beyond what Temporal signals handle |
| Kubernetes | Second cluster, or Hetzner target goes live |
**Leave out until federation**
| Component | Trigger |
| --- | --- |
| A2A | Agents must talk to agents operated by other organizations |
**Alternatives considered.** - *Full target stack immediately.* Matches the architecture diagram, but the operations load lands before the first client. - *Even leaner (no Temporal).* Saves one system, but approvals and follow-ups are the core product and need durability from the start.
**Consequences.** Each deferred component has a written trigger, so adding it is a decision, not drift. Interfaces are kept narrow (policy check, secret fetch, identity lookup) so the later swap to Vault, OPA or Keycloak replaces an implementation, not a design.
---
# Phase 1 Build Plan (about 13 weeks)
**Goal:** a working reference deployment on AWS serving two or three design partners with read-heavy work (briefings, triage, research, drafts that wait for approval), with every request logged and classified.
## Workstreams and milestones
| Weeks | Milestone | Deliverables |
| --- | --- | --- |
| 1–2 | Foundations | Terraform modules for control plane and a Level 2 data plane; Postgres + pgvector; KMS keys per principal; OTel collector with content filtering; audit log schema (hash-chained) |
| 3–4 | Model layer | vLLM on one shared GPU pool; Responses-compatible adapter; **conformance suite** green for the first model; UHNW eval suite v0; tier routing config |
| 5–6 | Orchestration and approvals | Agents SDK agents: triage, briefing, research, drafting, scheduling; Temporal workflows for daily briefing, inbound triage, follow-up tracking; approval workflow (ADR-008) with operator console |
| 7–8 | Connectors and memory | MCP servers for email, calendar, contacts and documents (read first, approval-shaped writes); episodic and semantic memory with promotion queue |
| 9–10 | Hardening | Policy module with R0–R3 and hard rules; kill switch; prompt-injection red team using hostile inbound email; isolation tests between two test principals; backup and restore drill |
| 11–13 | Design partners | Onboard two or three principals at Level 2; run read-heavy; request taxonomy and weekly review of every request type; eval suite extended with real (consented, anonymized) cases |
## Phase 1 exit criteria
- Two or more principals live, with no cross-principal data access in isolation tests.
- 100% of outbound actions passed through the authorization lifecycle, with audit entries that verify.
- Conformance suite and eval suite running in CI; model swap demonstrated once.
- Restore of a principal data plane from backup completed within a documented time.
- A request log large enough to rank the next twenty workflows by frequency and value.
## Key risks and mitigations
| Risk | Mitigation |
| --- | --- |
| Drafting quality from open weights falls short | Eval suite in month one; Tier 4 opt-in in the contract; operator edits feed style examples |
| “OpenAI-compatible” behavior differs per model | Conformance suite gates every model and engine change |
| Prompt injection through inbound content | Approval-shaped tools, no auto-promotion from external content, red-team in weeks 9–10 |
| Operator becomes a bottleneck | Batch R1 approvals, templates for routine R2, measure approval latency |
| Operator is a single point of failure | Documented runbooks and a trained backup before scaling beyond about four principals |
| GPU cost outruns usage | Shared pool, per-principal metering, dedicate only by contract |
## Phase 2 preview
Hetzner as second target with a tested restore; Keycloak when a second operator joins; OPA if policy outgrows code; first Level 3 deployment if a contract asks for it; ranked workflow backlog from the Phase 1 request log.
---
## A note on MetaLearn.org
This document is published for review on MetaLearn.org. Readers who run family offices or advise principals, and who want to take part as design partners in Phase 1, can reach out through the platform.
Nexus · Architecture Decision Records · Proposed, December 2026
Displaying Nexus ADRs and Phase 1 plan.md.
