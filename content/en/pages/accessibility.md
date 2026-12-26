---
title: Accessibility
desc: The museum aims to meet WCAG 2.2 at level AA. This page says what was done, what is tested, and what is still limited.
---

Last updated: 26 December 2026.

<!-- verify-at-launch: set this date to the day of the last change to this page before launch -->

The museum aims to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA.

## What was done

- **Every page can be read without JavaScript.** Some things need a script: the answers of the search, the explorer of connections, the choice that "Today" and "Surprise me" make for you, the entries of today's date on the home page, and the switches for the theme and for Room mode. Without a script, the search page shows lists from A to Z that hold every record. The explorer points to the record pages, which list the same connections. "Today" shows the days of the year as links, and "Surprise me" shows its list. The theme follows your device.
- **Structure.** Each page has one main heading, headings in order, named regions, and a "Skip to content" link as its first link.
- **Keyboard.** Every link and control can be reached and used with a keyboard. The focus is always visible.
- **Colour.** The museum has a light theme, Limewash, and a dark theme, Night. Both are complete. The page follows the setting of your device, and you can switch. Colour never carries meaning alone: links are underlined, and the line "Where and when" names the land and the chapter in words. On the tile map of the lands, each kind of mark has its own shape, and the page of a chapter names the same lands in words.
- **Text size.** Sizes follow your browser's settings. Pages reflow to one column on a narrow screen and when text is enlarged.
- **Other scripts.** A name in Arabic, Tifinagh or Hebrew is text, and not a picture. It is marked with its language and its direction, so that a screen reader can choose the right voice, and so that mixed text keeps its order. On the name plate of a page, a name in Tifinagh has its form in Latin letters beside it, and a name in Arabic has the Latin form that a source gives.
- **Motion.** The museum uses little motion. With "reduce motion" set on your device, page changes are instant and nothing is animated.
- **Room mode** gives large type and simple layouts for a television or a projector. The arrow keys of a keyboard or of a remote control then lead through the museum: left and right go earlier and later, and Enter chooses a link.
- **Shows.** Each story has a show with one slide to a screen, for a classroom, a television or a kiosk. The down arrow and the space bar go to the next slide.
- **Pictures** have a text alternative. Human remains are behind a notice and are opened only by choice.

## How it is tested

Automated checks run on every change to the museum. One check tests the pages with axe-core against WCAG 2.2 AA, on a phone and on a laptop, in both themes. It also tests every layout at screen sizes from a small phone to a 4K projector, with and without JavaScript, and in Room mode. Another check tests the contrast of every colour pair of both themes. The checks are in the public repository under [tools/check]({{repo}}/tree/main/tools/check). Automated checks do not find every barrier.

<!-- verify-at-launch: the accessibility test results on the launch build (axe-core, contrast, layouts); which browser engines were tested (the automatic run uses Chromium only); whether a person or an agent tested the pages with a screen reader, and with which one -->

## Known limits

- The text alternative of a picture comes from the description of the picture at its source. Some are short.
- Screen readers differ in how they read Tifinagh. For this reason the name plate of a page gives the form in Latin letters beside a name in Tifinagh.
- The explorer of connections needs a script and the graph service. When one of them is away, the record pages show the same connections.
- Some records hold only a few facts. They are complete as pages, and short.

<!-- verify-at-launch: where the text alternatives of the pictures of the launch build come from, and how many pictures have a short one -->

## Tell us about a barrier

If something does not work for you, please [tell us](/about/report/). Say which page, and which browser and assistive technology you use.
