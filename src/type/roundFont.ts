/* ------------------------------------------------------------------
   Rounded figlet-style lettering, built from a 5×5 bitmap font.

   Each bitmap pixel is doubled horizontally (cells are ~2:1 tall), then
   traced with marching squares on the "dual grid": every output cell looks
   at the 2×2 pixels around its corner and picks a glyph for that shape.
   The glyph table uses the soft, round family of the classic "colossal"
   figlet face — 8 for solid ink, d b Y P for rounded corners, . o ' " for
   thin edges — so curves come out round instead of blocky.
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
  Y: '#   #|#   #| ### |  #  |  #  ',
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
  ' ': '  |  |  |  |  ',
  "'": '#|#| | | ',
  '’': '#|#| | | ',
  '-': '   |   |###|   |   ',
  '.': ' | | | |#',
  '!': '#|#|#| |#',
  '?': '### |   #| ## |    | #  ',
};

/** Marching-squares glyphs, keyed TL TR BL BR. */
const TRACE: Record<string, string> = {
  '0000': ' ',
  '1111': '8',
  '1000': "'",
  '0100': "'",
  '0010': '.',
  '0001': '.',
  '1100': '"',
  '0011': 'o',
  '1010': '8',
  '0101': '8',
  '1001': '\\',
  '0110': '/',
  '0111': 'd',
  '1011': 'b',
  '1101': 'Y',
  '1110': 'P',
};

export const ROUND_ROWS = 6;

function bitmap(text: string): number[][] {
  const rows: number[][] = [[], [], [], [], []];
  const chars = [...text.toUpperCase()];
  chars.forEach((ch, i) => {
    const glyph = (G[ch] ?? G[' ']).split('|');
    for (let r = 0; r < 5; r++) {
      for (const c of glyph[r] ?? '') rows[r].push(c === '#' ? 1 : 0);
      if (i < chars.length - 1) rows[r].push(0);
    }
  });
  return rows;
}

/** Rows of `text` in the rounded face (6 rows tall). */
export function roundText(text: string): string[] {
  const S = bitmap(text).map((r) => r.flatMap((v) => [v, v]));
  const R = S.length;
  const C = S[0]?.length ?? 0;
  const px = (r: number, c: number) => (r < 0 || c < 0 || r >= R || c >= C ? 0 : S[r][c]);
  const out: string[] = [];
  for (let r = 0; r <= R; r++) {
    let line = '';
    for (let c = 0; c <= C; c++) {
      line += TRACE[`${px(r - 1, c - 1)}${px(r - 1, c)}${px(r, c - 1)}${px(r, c)}`];
    }
    out.push(line.replace(/\s+$/, ''));
  }
  return out;
}

export const roundWidth = (rows: string[]) => Math.max(0, ...rows.map((r) => r.length));
