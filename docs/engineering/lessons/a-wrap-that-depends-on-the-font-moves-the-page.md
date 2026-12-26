Summary: a row that fits with the web font and wraps with the font of the device moves the page when the font arrives; give such parts a fixed number of lines, and trust the check on the build machine over the check on the Mac.

On 26 December 2026 the browser check passed on the Mac (42 pages at 14 sizes) and failed on GitHub for the same
commit: the home page at 390 by 844 pixels on a slow network moved by 0.13 (the limit is 0.1). The name plate held
the Arabic and the Tifinagh name in one row that wrapped. With the web fonts the row had 18 pixels to spare. The
Linux machine drew the first paint with a wider font, in two lines; when the web fonts arrived the plate became one
line and everything under it moved up by 46 pixels. The Mac has narrow fonts for both scripts, so it never saw two
lines. The repair is decision D46.

How to apply:
- A part above the fold that holds Arabic or Tifinagh letters gets a number of lines that does not depend on the
  font: one form to a line, no row that wraps.
- To see the fault on the Mac, set the part to `font-family: monospace` in the browser and compare its height with
  the height in the web font, at 390, 640 and 1024 pixels wide.
- A check that passes on the Mac is not the last word. The run on GitHub is the measure: read its log before a merge.
- The Latin faces have a fallback face with adjusted metrics. The Arabic and Tifinagh faces have none, because no
  one font of the device is there to adjust.
- A row of keys that wraps is the same fault, also when its number of lines stays the same. On `/land/arabic/sidi/` one
  key of the Arabic letters went from the end of the first line to the start of the second, 1,160 pixels to the side:
  a shift of 0.10 with no part higher or lower. In the message of the check the two heights are then equal ("from 420 to
  420"); look for a move to the side. Such a row is a grid with columns that the page sets (`.az ul`, `.days`).
- To see the numbers of the build machine on the Mac, take the local faces "Georgia" and "Arial" out of the style
  sheet and set "Times New Roman" after the Arabic web font: the shift was 0.100, the places the same as on GitHub.
- The browser check now draws the indexes of Arabic names with a font of the device at 80 and at 125 per cent of the web
  font, the same on every machine (`withDeviceArabic` in `tools/check/browser.ts`). With the old row it gave 0.11 and 0.22.
