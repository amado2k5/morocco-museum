Summary: a comment in a written text (`<!-- verify-at-launch: … -->`) is printed on the page, in the show and in the search index unless the one function that reads written texts removes it; remove it there, and let a check fail on the words in any built file.

The page template of the fixed pages removed launch notes before it rendered them. The story template did not,
because it was written later and read its text through another function. The Markdown renderer escapes HTML, so
the note for the builders appeared on the page as text, in the slides of the show and in the search index. The
build, 39 checks and the browser check were green. A reader who opened the built page saw it.

How to apply:
- A rule about every written text lives in the one function that reads them all (`splitFront` in
  `site/lib/prose.ts`), not in a template. Removing a note keeps the line breaks, so error messages keep their
  line numbers.
- The check `html` fails when the words `verify-at-launch` are in any built file. A new kind of builders' note
  gets the same two things on the day it is invented: the removal and the check.
- After writing a page, open the built file and read it as a visitor. A green check says that the rules that
  exist are kept.
