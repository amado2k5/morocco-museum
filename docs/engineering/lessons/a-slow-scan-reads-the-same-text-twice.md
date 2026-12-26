Summary: a scan of the whole history that is slow is usually reading the same text many times; read each distinct stretch once, in pieces, and prove the scan on data where the answer is known.

On 26 December 2026 the rewritten history had to be read against the safety list. The first scan started two git processes
for each stored file and matched every version of a file whole. It had not ended after 40 minutes. One stream of
`git cat-file --batch` removed the processes, and the scan was still slow: the matcher builds the whole text again for each
harmless look-alike, so its time grows with the square of the length, and the longest files have many megabytes.

What worked: keep only the stretches whose window of three lines was not seen before (150 MB became 55 MB), cut them into
pieces of 100,000 characters with overlapping edges, and run three parts side by side. 17 seconds, with commit messages and
file names, which the first scan had left out in part.

How to apply:
- Measure one part before you start a scan of everything, and give it a line of progress.
- An edge must overlap by more than the longest match, or a name over a line break is lost.
- Run the same scan on the state before the repair. If it does not find what is known to be there, "nothing found" means nothing.
- In zsh a pattern that matches no file stops the command: name the files, or quote the pattern. A job started with `&` before that
  point goes on running unseen; count your own processes before you start again.
