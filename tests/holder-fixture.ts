/** Each form in which a file page names one of the two holders whose pictures the museum does not take. */
export const HOLDER_FORMS: [string, string][] = [
  ['the host', 'http://numismatics.org/collection/1.2.3'], ['the host in capitals', 'HTTP://NUMISMATICS.ORG/COLLECTION/1.2.3'], ['the host in a link', '<a href="https://numismatics.org/x">a coin</a>'],
  ['the host in an address', 'https://example.net/?from=https%3A%2F%2Fnumismatics.org%2Fx'],
  ['the pictures of the Smithsonian', 'https://ids.si.edu/ids/deliveryService?id=1'], ['another host of it', 'see africa.SI.edu/collections'], ['its first host', 'si.edu'],
  ['the society by name', 'Courtesy of the American Numismatic Society, New York'], ['in capitals', 'AMERICAN NUMISMATIC SOCIETY'], ['in small letters', 'photo: american numismatic society'],
  ['in French', 'Don de la Société américaine de numismatique'], ['in French capitals without accents', 'SOCIETE AMERICAINE DE NUMISMATIQUE'], ['in French, the other order', 'Société numismatique américaine'],
  ['over two lines', 'American Numismatic\nSociety'], ['over two lines in French', 'Société américaine\r\n  de numismatique'], ['in markup', '<b>American</b>&nbsp;Numismatic<br>Society'], ['in a file name', 'File:American_Numismatic_Society_1.jpg'],
  ['the Smithsonian', 'Smithsonian Institution'], ['the Smithsonian in capitals', 'THE SMITHSONIAN'], ['its magazine', "Smithsonian's collections"], ['the Smithsonian in French', "l'Institution smithsonienne"],
];
