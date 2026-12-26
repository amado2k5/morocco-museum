Summary: the disk and the memory of this Mac are shared with other sessions; the same command takes 0.4 s or 42 s, so give every command a long time limit, run long ones in the background, keep `dist/` on the internal disk, and run a timed-out test again alone.

On 26 December 2026 `node site/build.ts` wrote 763 pages in 0.4 s, in 2.5 s and in 42.1 s within one hour, on the
same commit. The whole test suite hit its 180 s limit in the Workers runtime tests during one of the slow moments
and passed alone later. Nothing in the output says that the disk is the cause.

The memory is shared too. With 5.1 of 6.1 GB of swap in use by all sessions, the start of the four Workers in the
local runtime (`tests/workers/site-workerd.test.js`) took more than its limit of 180 s in one run and 40 s in the
next; a probe showed 42 s for one write to the stand-in bucket, then no delay at all.

Later on the same day the start took 412 s, measured with no limit (83 s to load the runtime's own code from the
disk, then 330 s until the four Workers listened). The test failed ten times on the Mac for that reason alone. On
GitHub the same commit started the runtime in 0.8 s and the test passed. The limit of the test was not raised.

How to apply:
- A time-out is not a failed test. Run the file alone, and a second time, before you read anything into it.
- Before a heavy command, read `sysctl vm.swapusage` and `memory_pressure`; with less than 1 GB of free swap run one
  heavy process at a time.
- Start every shell command with `cd /Volumes/morocco-build/morocco-museum && …`: the working directory goes back to
  the scratch folder after each command.
- Keep `dist/` as a link to a folder on the internal disk (decision D31).
- Do not measure speed on this machine and write the number into a document as a property of the code.
