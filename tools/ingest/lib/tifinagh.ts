// The Latin form of a word in Tifinagh, by the alphabet of the Institut Royal de la Culture Amazighe (IRCAM).
// The museum shows a Tifinagh form only when a source gives it; the Latin form beside it is computed here, and the
// page says so. Each letter was checked in two ways on 26 December 2026: against its name in the Unicode Character
// Database (YAGH, YADD, YAA), and against the 2,221 entities of the stored copy of Wikidata that carry both a label
// in Tifinagh (zgh) and a label in Latin letters (shi) of the same length (decision D32 gives the counts).
const LETTERS: Record<string, string> = {
  'ⴰ': 'a', 'ⴱ': 'b', 'ⴳ': 'g', 'ⴷ': 'd', 'ⴹ': 'ḍ', 'ⴻ': 'e', 'ⴼ': 'f', 'ⴽ': 'k', 'ⵀ': 'h', 'ⵃ': 'ḥ', 'ⵄ': 'ɛ', 'ⵅ': 'x',
  'ⵇ': 'q', 'ⵉ': 'i', 'ⵊ': 'j', 'ⵍ': 'l', 'ⵎ': 'm', 'ⵏ': 'n', 'ⵓ': 'u', 'ⵔ': 'r', 'ⵕ': 'ṛ', 'ⵖ': 'ɣ', 'ⵙ': 's', 'ⵚ': 'ṣ',
  'ⵛ': 'c', 'ⵜ': 't', 'ⵟ': 'ṭ', 'ⵡ': 'w', 'ⵢ': 'y', 'ⵣ': 'z', 'ⵥ': 'ẓ', 'ⵯ': 'ʷ',
};

/** True when every letter of the text is a letter of the IRCAM alphabet (spaces, hyphens and digits may stand between). */
export function isIrcam(text: string): boolean {
  return /[\u2d30-\u2d7f]/u.test(text) && [...text].every((c) => c in LETTERS || /[\s\-0-9'’.]/u.test(c));
}

/**
 * The Latin form, letter for letter. Tifinagh has no capitals, so only the first letter gets one, and the tool
 * does not decide which later word is a name. Returns undefined when the text holds a letter outside the IRCAM
 * alphabet (a Tuareg letter, for example): the museum then shows no Latin form and does not guess.
 */
export function tifinaghToLatin(text: string): string | undefined {
  if (!isIrcam(text)) return undefined;
  const plain = [...text].map((c) => LETTERS[c] ?? c).join('');
  return plain.replace(/\p{L}/u, (first) => first.toUpperCase());
}
