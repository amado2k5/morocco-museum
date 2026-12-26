Summary: before you reverse a choice of the engine you copy, read the document that gives its reason; a later audit that proposes the opposite may not know the cost that the first choice avoided.

On 26 December 2026 the builder wrote into the first draft of the decisions that stylesheets and scripts get a
fingerprint in their names. The audit of the live Egypt site had proposed it, after Egypt's second deploy went red
on old stylesheets at the edge. An hour later the builder read Egypt's first engineering document. It gives the
reason for stable names: a fingerprint is a line baked into every page, so one changed style uploads every page
again, which is the deploy-churn pitfall that the founder's prompt names. Egypt's own repair (the Worker judges the
age of its edge copies) keeps the stable names and was proved in production. The draft was corrected before the
first commit (decision D14).

How to apply:
- When two documents disagree about a choice, find the one that states the cost of each side.
- A proposal in an audit is evidence of a fault, not yet a design. Ask what the proposed cure costs.
- Read the engine's own reasons (`01`, `decisions.md` of the Egypt repository) before changing how the engine works.
