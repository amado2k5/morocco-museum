Summary: a test states what its writer believed on the day; when a review names a fault and a test fails on the repair, the test may be the fault's guard. Read what the test claims, change it to the right rule with the review's case as a fixture, and say so in the journal.

Two tests of Set 3 failed when faults of the fresh review were repaired:

- `tests/dates.test.ts` expected "c. 1930" for a date known to the decade. That was the fault itself, written as
  an expectation.
- `tests/rulers.test.ts` expected that "Later" of one ruler and "Earlier" of the next lead back to each other for
  every ruler. That holds for a ruler with one rule. For a sultan who ruled twice the right steps do not lead
  back, and the old test would have refused the repair.

The commission says: never weaken a check. Changing a test is not weakening it when the new test is stricter
about the truth: the new date test holds eight written forms of a decade, and the new rulers test holds that no step
contradicts the source's own "Succeeded by". But the difference must be visible, or the next reader sees only "a
failing test was edited".

How to apply:
- When a repair makes a test fail, write down in one sentence what the test claims. If the claim is the fault,
  replace it; if the claim is right, the repair is wrong.
- The replacement uses the case of the review as its fixture, and holds at least as much as the test before.
- Name the changed test in the commit and in the journal of the set.
- When a test is written from the output of the code ("it prints c. 1930, so expect c. 1930"), it tests nothing.
  Write the expectation from the rule, before looking at the output.
