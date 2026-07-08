/**
 * 15x15 maze tuned for a round 466px watch face.
 * Legend: '#' wall, '.' pellet, 'o' power pellet, '-' ghost-house door,
 * ' ' open floor (ghost house interior). Row 7 is a wrap-around tunnel.
 * Layout is left-right symmetric, fully connected and free of dead ends.
 */
export const MAZE = [
  '###############',
  '#o.....#.....o#',
  '#.###.....###.#',
  '#...#.#.#.#...#',
  '###.#.....#.###',
  '#.....#-#.....#',
  '#.###.# #.###.#',
  '......###......',
  '#.###.....###.#',
  '#...#.#.#.#...#',
  '###.#.#.#.#.###',
  '#.............#',
  '#.###.###.###.#',
  '#o...........o#',
  '###############',
];

export const ROWS = MAZE.length;
export const COLS = MAZE[0].length;

// Key positions (row, col)
export const DOOR = { r: 5, c: 7 };       // ghost-house door
export const HOUSE = { r: 6, c: 7 };      // ghost-house interior
export const HOUSE_EXIT = { r: 4, c: 7 }; // first corridor tile above the door
export const PAC_SPAWN = { r: 11, c: 7 };
export const TUNNEL_ROW = 7;

export function tileAt(r, c) {
  if (r < 0 || r >= ROWS) return '#';
  const cc = ((c % COLS) + COLS) % COLS;
  return MAZE[r][cc];
}

// Walkable for Pac-Man (door and house are off limits).
export function pacWalkable(r, c) {
  const t = tileAt(r, c);
  return t !== '#' && t !== '-' && t !== ' ';
}

// Walkable for a roaming ghost (door handled separately by exit/enter states).
export function ghostWalkable(r, c) {
  const t = tileAt(r, c);
  return t !== '#' && t !== '-' && t !== ' ';
}

// Fresh pellet grid for a new level: 2 = power pellet, 1 = pellet, 0 = none.
export function buildPellets() {
  const grid = [];
  let total = 0;
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      const t = MAZE[r][c];
      if (t === '.') { row.push(1); total++; }
      else if (t === 'o') { row.push(2); total++; }
      else row.push(0);
    }
    grid.push(row);
  }
  return { grid, total };
}
