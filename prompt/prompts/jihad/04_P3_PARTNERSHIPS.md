# P3 — Jihad: flagship partnership + campaign workflow
Prerequisite RESCUE_READY and P3 contract READY. Branch jihad/p3-partnerships. M06/M07/M15/M16 frontend.

Build:
- Public partner directory filter and profiles; authenticated org formal request with purpose, capabilities/responsibilities, pending/accepted/declined/paused states, incoming/outgoing and event history. Mutual acceptance shown; no follower model.
- NGO/authorized org campaign create form with typed resource goals, deadline, objective, invitation/join and participant list; donation contribution/pledge flows. Clearly distinguish pledged, reserved and confirmed; use real contribution/handovers, no random metrics.
- Integrate campaign context into P2 listing/claim/need UI and matching. Show progress with quantity/unit and partner contributions; accessible visualization and empty states. Role dashboards and /impact aggregate confirmed values with demo label and definitions.
- Landing story focuses SDG 17 cross-sector coordination, not only hunger; CTA to partnerships/campaigns. Do not make fake partnership claims.
- UI tests for request acceptance/authorization, campaign partial/complete, progress states, error form and mobile. 
After backend merge, test actual Business A partnership with NGO; second partner contributes, separate actor approves/receiver confirms, verify progress only changes after confirmation; public impact real API. Document coordination/jihad/p03.md with real-path evidence and SHA. Show strongest judge workflow end to end.
