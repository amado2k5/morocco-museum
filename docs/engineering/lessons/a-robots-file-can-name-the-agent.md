Summary: a robots.txt can close a site to one robot by name; this harvest is run by Claude, so a site that names ClaudeBot or another agent of Claude is closed to it whatever name the script sends. Read the robots.txt of the page host and of the file host for all three (all robots, the harvest's name, the agent's names), and let one list close the host for the harvest, the ingest, the media tools and the check.

The groundwork gathered 2,050 files from numismatics.org and 41 pictures from ids.si.edu. Its scripts send the
name "islam.museum research". The robots.txt of numismatics.org has no rule for that name and one for ClaudeBot:
`Disallow: /`. The robots.txt of ids.si.edu names a few search engines and closes the host to every other robot.
Set 3 then built five coin pages with ten photographs from the first host, and a helper's report said "open data".
The licence of the data was open. The site had still said no to the program that fetched it. The founder read the
two files again on 26 December 2026, and the coins were taken out before the set merged (decision D63).

Why no check saw it: the list of closed sites existed, with 64 rows from the sister museum, and a check read it.
But the check looked only at the list of sources, it made an exception for a data file with an open licence, and
nothing tied the list to the harvest manifest. A rule that is kept in one place and broken in three others is
not kept.

How to apply:
- Before the first request to a site, and before a tool reads a folder of the harvest, read the robots.txt of the
  host of the pages and of the host of the files (pictures often come from another host). Read it for `*`, for
  the name that the script sends, and for ClaudeBot, Claude-Web, Claude-User, Claude-SearchBot and anthropic-ai.
- When it says no, add a row to `schema/closed-sites.json` with the words of the file and the day. The row closes
  the host for the harvest helper, the reader of the manifest, the list of pictures and the check.
- An open licence answers "may this be copied?". The robots.txt answers "may this program fetch it?". Both must
  say yes.
- A report of a helper that says "open data" is a statement about the licence. Ask it also for the robots.txt
  of each host, with the line that allows the fetch.
- The harvest helper now does this for every request of `fetch`; before you open a single page without it, ask
  `python3 -I scripts/common.py --may-fetch <url>` (D69).
