# Nexus POE · implementation plan (v2)

The site in `public/` publishes the twelve Nexus ADRs and the Phase 1 plan. Those
documents are design input. This folder turns them into work that Claude Code
can execute.

- [`nexus-poe.instructions.yaml`](nexus-poe.instructions.yaml) is the plan: 4
  tracks, 15 milestones and 71 tasks. Each task names its owner, the ADRs it
  implements, its dependencies, the files it produces, and the shell commands
  that prove it is done.
- [`cloud-cost-comparison.md`](cloud-cost-comparison.md) compares AWS and Azure
  costs for the demo slice. It picks the reference cloud.
- [`tools/validate_plan.py`](tools/validate_plan.py) checks the task graph:
  ids, dependencies, agents, gates, the H5 trigger, and cycles.

Nothing in this folder is served by the Worker. Only `public/` is deployed.

## What changed in v2

v1 spent 13 weeks building before anyone saw it. v2 keeps the architecture and
the gate discipline, and changes the order so selling starts after about a
month of evenings.

| Track | Milestones | What it delivers |
| --- | --- | --- |
| Decisions | DEC | Entity/repo, reference cloud (by cost), cost caps. Model strategy may stay open until real data. |
| Demo | P0 → M1 → M2L → M3 → M5T → DEMO | Approvals end to end on synthetic principals, a hosted model behind LiteLLM, and a thin portal: passkey sign-in, the agent charter, and the approval inbox. Ends with a demo script and a recorded walkthrough, and outreach starts. |
| Business (founder) | B | Attorney review, target list and pilot offer, contract template, insurance, backup operator. One gate before outreach and one before real data. |
| Hardening | H1–H6, REAL | Connectors for partners' actual stacks, memory, hardening, the full portal, open-weight inference (only when its trigger fires), and the Phase 1 exit. **No real principal data until H3 and the business real-data gate both pass.** |

Other rules in v2:

- **Cost caps.** Each environment has a monthly cap until the first paying
  contract. At 100% of the cap, request-driven services scale to zero and
  deployments are blocked. GPU instance types are denied until H5.
- **Open-weight models by trigger only.** vLLM and GPUs arrive when one of
  three things happens: a paying principal's data policy requires it, the
  model-strategy decision says open-weight-first, or hosted spend exceeds the
  cost of one GPU node for two months in a row.
- **Reference cloud by cost.** It is about $255–263/month on either cloud at
  list prices. Azure's self-funded startup credits make it cheaper in year one.
  Without them, AWS is cheaper. DEC.3 applies for the credits and records the
  result. An Azure choice amends ADR-011.
- **Open decisions stay open.** Where the service lives (Nexus-native or a
  separate entity) and open-weight-first vs hosted-first are recorded as
  founder decisions, not assumed. `config.target_repo` is a placeholder.
- **Confidentiality.** This repo is public. Business-track documents live only
  in the private implementation repo.

## Running it

```bash
python3 implementation/tools/validate_plan.py implementation/nexus-poe.instructions.yaml

claude "Read implementation/nexus-poe.instructions.yaml in the ardeshir.org repo. \
Execute the demo track in dependency order, following execution_rules. \
Stop at each gate and write the gate report."
```

Each gate writes `docs/gates/<id>.md` and stops for a human go-ahead.
