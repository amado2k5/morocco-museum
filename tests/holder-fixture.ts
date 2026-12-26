/** Each form in which a file page names one of the two holders whose pictures the museum does not take. */
export const HOLDER_FORMS: [string, string][] = [
  ['the host', 'http://numismatics.org/collection/1.2.3'], ['the host in capitals', 'HTTP://NUMISMATICS.ORG/COLLECTION/1.2.3'], ['the host in a link', '<a href="https://numismatics.org/x">a coin</a>'],
  ['the host in an address', 'https://example.net/?from=https%3A%2F%2Fnumismatics.org%2Fx'],
  ['the pictures of the Smithsonian', 'https://ids.si.edu/ids/deliveryService?id=1'], ['another host of it', 'see africa.SI.edu/collections'], ['its first host', 'si.edu'],
  ['the society by name', 'Courtesy of the American Numismatic Society, New York'], ['in capitals', 'AMERICAN NUMISMATIC SOCIETY'], ['in small letters', 'photo: american numismatic society'],
  ['in French', 'Don de la Société américaine de numismatique'], ['in French capitals without accents', 'SOCIETE AMERICAINE DE NUMISMATIQUE'], ['in French, the other order', 'Société numismatique américaine'],
  ['over two lines', 'American Numismatic\nSociety'], ['over two lines in French', 'Société américaine\r\n  de numismatique'], ['in markup', '<b>American</b>&nbsp;Numismatic<br>Society'], ['in a file name', 'File:American_Numismatic_Society_1.jpg'],
  ['the Smithsonian', 'Smithsonian Institution'], ['the Smithsonian in capitals', 'THE SMITHSONIAN'], ['its magazine', "Smithsonian's collections"], ['the Smithsonian in French', "l'Institution smithsonienne"],
  ['with an entity', 'Soci&eacute;t&eacute; am&eacute;ricaine de numismatique'], ['with an entity escaped twice', 'Soci&amp;eacute;t&amp;eacute; am&amp;eacute;ricaine de numismatique'], ['escaped three times', 'Soci&amp;amp;eacute;t&amp;amp;eacute; numismatique am&amp;amp;eacute;ricaine'],
  ['with numbers', 'Soci&#233;t&#xE9; am&#0233;ricaine de numismatique'], ['with numbers escaped', 'Soci&amp;#233;t&amp;#xe9; am&amp;#233;ricaine de numismatique'], ['without the semicolon', 'Soci&eacutet&eacute am&eacutericaine de numismatique'],
  ['a letter of the name as a number', 'Smith&#115;onian Institution'], ['a host with a stop as an entity', 'https://numismatics&#46;org/x'], ['a host with a named stop', 'ids.si&period;edu'], ['a host behind an escaped entity', 'https://ids&amp;#46;si&amp;#46;edu/x'],
  ['escaped markup', '&lt;b&gt;American&lt;/b&gt;&amp;nbsp;Numismatic&lt;br&gt;Society'], ['a tag inside the word', 'Smith<b>son</b>ian'], ['an escaped tag inside the word', 'Smith&lt;wbr&gt;sonian'], ['a link in escaped markup', '&lt;a href=&quot;https://numismatics.org/x&quot;&gt;a coin&lt;/a&gt;'],
  ['wide letters', 'Ｓｍｉｔｈｓｏｎｉａｎ'], ['an entity in the code of an address', 'https://example.net/?q=Soci%26eacute%3Bt%26eacute%3B+am%C3%A9ricaine+de+numismatique'], ['a code that is coded again', 'https://example.net/?from=numismatics%252Eorg'],
];
