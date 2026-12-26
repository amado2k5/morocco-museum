---
title: Privacy
desc: No accounts, no cookies, no tracking, no advertising. What happens when you visit, and what does not.
---

Last updated: 26 December 2026.

<!-- verify-at-launch: set this date to the day of the last change to this page before launch -->

## In short

The museum is a set of files that were built ahead of time. It asks you for no account, no email address and no name. It sets no cookies, loads no tracking code, and shows no advertising.

## What the museum does not collect

The museum collects no personal data about its visitors: no names, no email addresses, no profiles. It has no form for your data. Its only forms are the search forms and the form of the explorer of connections, and the sections below say what they do. Typefaces, styles, pictures and the museum's own scripts are served from the museum itself, and not from other services. With each page, the museum tells your browser to load nothing from another site.

## What stays on your own device

The museum keeps only these choices in your browser's own storage, and it never sends them anywhere:

- **The theme** (Limewash or Night), when you choose one with the switch. Before that, the page follows the setting of your device.
- **Room mode**, when you switch it on. It stays on until you switch it off. An address that holds `?room=1` also switches Room mode on, for that tab only. Most browsers forget this when you close the tab.

You can clear these choices in your browser's settings. The museum works without them.

The search runs on your device. The page fetches small parts of the index, chosen by the first letters of your words, and compares them there. What you type goes to no search service. The network that delivers the files sees which parts your browser asks for. The search page writes your words into its own address, so that you can come back to the results. They stand behind the sign #, and a browser sends that part of an address to no server. The quick search in the header and the place search on the home page open the search page in the same way. So your words stay in the history of your browser, and neither the museum nor the network gets them. An old link to the search can still hold words behind a question mark. Your browser sends those with its requests for the page and the files of the page, and the page then moves them behind the sign #. A number that can be a year is the one exception: the page then asks the museum whether it has a page for that year.

"Today" and "Surprise me" make their choice on your device. "Today" reads the date from the clock of your device and then asks the museum for the page or the small file of that day. "Surprise me" chooses one page of a fixed list by chance. Nothing else is sent.

## Who delivers the files

The pages are delivered through the network of Cloudflare, like the pages of islam.museum, and the files are served from the museum's own storage there. Like every service on the internet, the network needs the IP address of your device to send you a file, and it handles that address under its own policy.

The museum's own program on that network answers each request for a page or a file. It looks only at the address that you ask for and at a few technical headers about the copy or the part of a file that your browser wants. It does not look at your IP address, at the name of your browser or at the page that you came from. It sets and reads no cookie, and it writes no log.

Cloudflare can count visits at the edge of its network, without cookies; such counts are totals only.

<!-- verify-at-launch: what Cloudflare counts for this host at the edge of the zone, and that the count uses no cookie; the code of the museum cannot show this -->

Cloudflare also adds one small script to every page of islam.museum and its sister sites, at the address `/.webmcp/bridge.js`. It is meant for browsers with a built-in AI assistant, so that the assistant can ask a site questions. In every other browser it stops at once. In a browser of that kind it looks for a service that this museum does not have, and finds nothing. The museum's own pages do not use it, and the museum's own program does not serve it.

<!-- verify-at-launch: on the live pages, the zone adds the script tag /.webmcp/bridge.js; read what the script does in a browser with and without a built-in assistant, and which address it asks for -->

## The graph service

One part of the museum asks a small service a question when you use it: the explorer of connections. The explorer sends the service the letters that you type to find a record, and the records that you choose. The service answers a fixed set of questions about the museum's public records. It has no accounts and sets no cookie. It only reads the records. Its one write each day is a mark that keeps its database awake, and the mark holds nothing about a visitor. The service writes nothing about you in its database or in a log.

So that no one can overload the service, Cloudflare counts the questions that come from one IP address in one minute. The service gives your IP address to that counter and does not keep it. The count is not kept after that.

## When you contact us

If you open a report on GitHub, we see what you choose to send, and use it only to reply and to correct the museum. What you write on GitHub is public and falls under GitHub's own terms and privacy statement.

## People the museum writes about

The museum describes people of history and of the present through published, public facts that are tied to their sources. If you find an error about a person, or something that concerns you, [tell us](/about/report/). Corrections about living people come first.

## Links to other sites

The museum links to sources and to the museums that hold objects. When you follow a link, the policy of that site applies. Your browser tells that site at most that you come from morocco.islam.museum, and not which page you read.

## The parent museum

morocco.islam.museum is part of islam.museum. The [privacy statement of islam.museum](https://islam.museum/en/privacy/) says who operates it and which law applies.

<!-- verify-at-launch: the privacy statement of islam.museum is at this address and covers this museum -->

## Changes to this page

When the way the site works changes, this page changes first. Every change is in the public history of the repository.
