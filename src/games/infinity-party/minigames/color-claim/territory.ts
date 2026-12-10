/** Claim a closed trail and every cell cut off from the board boundary. */
export function closeTerritory(owner: Int8Array, trail: Iterable<number>, who: number, columns: number) {
  const rows = owner.length / columns;
  for (const cell of trail) owner[cell] = who;
  const outside = new Uint8Array(owner.length);
  const queue: number[] = [];
  const visit = (x: number, y: number) => {
    if (x < 0 || x >= columns || y < 0 || y >= rows) return;
    const cell = y * columns + x;
    if (outside[cell] || owner[cell] === who) return;
    outside[cell] = 1;
    queue.push(cell);
  };
  for (let x = 0; x < columns; x++) {
    visit(x, 0);
    visit(x, rows - 1);
  }
  for (let y = 0; y < rows; y++) {
    visit(0, y);
    visit(columns - 1, y);
  }
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i], x = cell % columns, y = Math.floor(cell / columns);
    visit(x - 1, y);
    visit(x + 1, y);
    visit(x, y - 1);
    visit(x, y + 1);
  }
  for (let i = 0; i < owner.length; i++) if (!outside[i]) owner[i] = who;
}
