/* ------------------------------------------------------------------
   Compact 5-row block font for <AsciiTitle />. '#' = filled cell.
   Covers A–Z, 0–9, space, apostrophe, hyphen, period, !, ?.
   Rendered with █ (U+2588) in a system monospace stack, because the
   web-font subsets don't carry block elements and mixing fonts would
   break the column grid.
   ------------------------------------------------------------------ */

const G: Record<string, string> = {
  A: ' ### |#   #|#####|#   #|#   #',
  B: '#### |#   #|#### |#   #|#### ',
  C: ' ####|#    |#    |#    | ####',
  D: '#### |#   #|#   #|#   #|#### ',
  E: '#####|#    |#### |#    |#####',
  F: '#####|#    |#### |#    |#    ',
  G: ' ####|#    |#  ##|#   #| ####',
  H: '#   #|#   #|#####|#   #|#   #',
  I: '###| # | # | # |###',
  J: '  ###|    #|    #|#   #| ### ',
  K: '#   #|#  # |###  |#  # |#   #',
  L: '#    |#    |#    |#    |#####',
  M: '#   #|## ##|# # #|#   #|#   #',
  N: '#   #|##  #|# # #|#  ##|#   #',
  O: ' ### |#   #|#   #|#   #| ### ',
  P: '#### |#   #|#### |#    |#    ',
  Q: ' ### |#   #|# # #|#  # | ## #',
  R: '#### |#   #|#### |#  # |#   #',
  S: ' ####|#    | ### |    #|#### ',
  T: '#####|  #  |  #  |  #  |  #  ',
  U: '#   #|#   #|#   #|#   #| ### ',
  V: '#   #|#   #|#   #| # # |  #  ',
  W: '#   #|#   #|# # #|## ##|#   #',
  X: '#   #| # # |  #  | # # |#   #',
  Y: '#   #| # # |  #  |  #  |  #  ',
  Z: '#####|   # |  #  | #   |#####',
  '0': ' ### |#  ##|# # #|##  #| ### ',
  '1': ' # |## | # | # |###',
  '2': '#### |    #| ### |#    |#####',
  '3': '#### |    #| ### |    #|#### ',
  '4': '#   #|#   #|#####|    #|    #',
  '5': '#####|#    |#### |    #|#### ',
  '6': ' ### |#    |#### |#   #| ### ',
  '7': '#####|    #|   # |  #  |  #  ',
  '8': ' ### |#   #| ### |#   #| ### ',
  '9': ' ### |#   #| ####|    #| ### ',
  ' ': '   |   |   |   |   ',
  "'": '#|#| | | ',
  '’': '#|#| | | ',
  '-': '   |   |###|   |   ',
  '.': ' | | | |#',
  '!': '#|#|#| |#',
  '?': '### |   #| ## |    | #  ',
};

export const ASCII_ROWS = 5;
export const FILL = '█';

/** Rows of the word in the block font. `wide` doubles each cell horizontally (square pixels). */
export function renderAscii(text: string, wide = false): string[] {
  const rows = Array.from({ length: ASCII_ROWS }, () => '');
  const chars = [...text.toUpperCase()];
  chars.forEach((ch, i) => {
    const glyph = (G[ch] ?? G[' ']).split('|');
    for (let r = 0; r < ASCII_ROWS; r++) {
      let line = glyph[r] ?? '';
      if (i < chars.length - 1) line += ' ';
      rows[r] += line;
    }
  });
  return rows.map((row) => {
    const filled = row.replace(/#/g, FILL);
    return wide ? [...filled].map((c) => c + c).join('') : filled;
  });
}
