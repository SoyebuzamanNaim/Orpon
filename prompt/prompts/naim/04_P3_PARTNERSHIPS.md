# P3 — Naim: SDG 17 partnership hub, campaigns, collective impact
Prerequisite RESCUE_READY, P3 contract frozen. Branch naim/p3-partnerships. Own M06/M07/M15/M16 backend and integrate campaign linkage with P2.

Implement:
- SQL/API for verified organization partnership requests, purpose/responsibilities/capabilities, mutual consent accept/decline/withdraw, pause/end/resume, activity history, prevent duplicate equivalent active relation, authorization and audit. Not social followers.
- Campaign organizer, target(s) with category/unit/qty/deadline, invitations/join, verified participants, pledge and actual linked allocation contributions, state transitions. No financial donations. Keep pledged/reserved/confirmed distinct; do not increment confirmed on contribution declaration.
- Link actual allocation confirmation atomically/idempotently to campaign and need/impact events; prevent double counting allocation across campaign or target, no mixing units. Add public safe aggregate and scoped org/actor impact endpoints, active accepted partnerships, fulfilled needs, joint campaigns, confirmed delivered resources, failed/expired counts. Label synthetic/demo.
- Role dashboard endpoints relevant to capabilities; no private beneficiary/organization info. Match capacity and resource needs with partnership context without bypassing gates.
- Tests: unauthorized partner accept, duplicate relation, participant permissions, campaign pledge vs confirmed actual delivery, partial multi-party fulfilment, no double-count, aggregate scope, unrelated org access. Run DB migration + integration with actual P2 handover and all checks.
Handoff coordination/naim/p03.md. Merge backend then Jihad sync, test actual multi-party campaign; PARTNERSHIP_READY only after two separate organizations accept partnership and confirmed deliveries update campaign/impact.
