Summary: the disk and the memory of this Mac are shared with other sessions; the same command takes 0.4 s or 42 s on the drive, so do the daily work in a working copy on the internal disk (suite 5 s, not 400 s), commit and push often, give every command a long time limit, and run a timed-out test again alone.

On 26 December 2026 `node site/build.ts` wrote 763 pages in 0.4 s, in 2.5 s and in 42.1 s within one hour, on the
same commit. The whole test suite hit its 180 s limit in the Workers runtime tests during one of the slow moments
and passed alone later. Nothing in the output says that the disk is the cause.

The memory is shared too. With 5.1 of 6.1 GB of swap in use by all sessions, the start of the four Workers in the
local runtime (`tests/workers/site-workerd.test.js`) took more than its limit of 180 s in one run and 40 s in the
next; a probe showed 42 s for one write to the stand-in bucket, then no delay at all.

Later on the same day the start took 412 s, measured with no limit (83 s to load the runtime's own code from the
disk, then 330 s until the four Workers listened). The test failed ten times on the Mac for that reason alone. On
GitHub the same commit started the runtime in 0.8 s and the test passed. The limit of the test was not raised.

In the afternoon of the same day the whole work was moved: a git worktree in the session's scratch folder on the
internal disk, with its own `node_modules`. The same tree, the same commands:

| | On the image on the shared drive | On the internal disk |
|---|---|---|
| `npm test` (1,385 tests) | 183 to 463 s in five runs, and the runtime tests timed out in some | 5 s, all pass |
| `npm run build` | 165 to 586 s (1,990 pages) | 1.2 to 1.9 s (3,588 pages) |

Hours had gone into waiting before the measurement was made. The place of the files was the whole cause (D55).

How to apply:
- Work in a worktree on the internal disk. Keep on the drive only what is large: the harvest, the work folder, the
  main clone. The scratch folder can be cleared by a restart: commit and push after every step that passes.
- When a command is a hundred times slower than its work explains, measure it in another place before you build
  around it.
- A time-out is not a failed test. Run the file alone, and a second time, before you read anything into it.
- Before a heavy command, read `sysctl vm.swapusage` and `memory_pressure`; with less than 1 GB of free swap run one
  heavy process at a time.
- Start every shell command with `cd /Volumes/morocco-build/morocco-museum && …`: the working directory goes back to
  the scratch folder after each command.
- Keep `dist/` as a link to a folder on the internal disk (decision D31).
- Do not measure speed on this machine and write the number into a document as a property of the code.
