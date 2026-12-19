export interface Positioned {
  x: number;
  y: number;
}

/**
 * Shortest signed toroidal displacement from `from` to `to` along an axis of length `size`.
 * Result lies in [-size/2, size/2].
 */
export function toroidalDelta(from: number, to: number, size: number): number {
  let d = to - from;
  const half = size * 0.5;
  if (d > half) {
    d -= size;
  } else if (d < -half) {
    d += size;
  }
  return d;
}

/** Wraps a coordinate into [0, size). */
export function wrapCoord(value: number, size: number): number {
  const wrapped = value % size;
  return wrapped < 0 ? wrapped + size : wrapped;
}

/**
 * Uniform spatial hash grid over a toroidal 2D world.
 * Eliminates O(n^2) neighbor queries while respecting wrap-around distances.
 */
export class SpatialHash<T extends Positioned> {
  readonly width: number;
  readonly height: number;
  readonly cols: number;
  readonly rows: number;
  readonly cellW: number;
  readonly cellH: number;
  private readonly cells: T[][];

  constructor(width: number, height: number, targetCellSize: number) {
    this.width = width;
    this.height = height;
    const safeCellSize = Math.max(1, targetCellSize);
    this.cols = Math.max(1, Math.floor(width / safeCellSize));
    this.rows = Math.max(1, Math.floor(height / safeCellSize));
    this.cellW = width / this.cols;
    this.cellH = height / this.rows;
    this.cells = Array.from({ length: this.cols * this.rows }, () => []);
  }

  clear(): void {
    for (let i = 0; i < this.cells.length; i++) {
      this.cells[i].length = 0;
    }
  }

  insert(item: T): void {
    const col = this.colOf(item.x);
    const row = this.rowOf(item.y);
    this.cells[row * this.cols + col].push(item);
  }

  rebuild(items: readonly T[]): void {
    this.clear();
    for (let i = 0; i < items.length; i++) {
      this.insert(items[i]);
    }
  }

  /**
   * Appends all items within toroidal Euclidean distance <= radius of (x, y) into `out`.
   * Reusing `out` avoids per-tick heap allocations in hot loops.
   */
  queryRadiusInto(x: number, y: number, radius: number, out: T[]): T[] {
    out.length = 0;
    if (radius < 0) return out;

    const rSq = radius * radius;
    const wx = wrapCoord(x, this.width);
    const wy = wrapCoord(y, this.height);

    const rawMinCol = Math.floor((wx - radius) / this.cellW);
    const rawMaxCol = Math.floor((wx + radius) / this.cellW);
    const rawMinRow = Math.floor((wy - radius) / this.cellH);
    const rawMaxRow = Math.floor((wy + radius) / this.cellH);

    const scanAllCols = rawMaxCol - rawMinCol + 1 >= this.cols;
    const scanAllRows = rawMaxRow - rawMinRow + 1 >= this.rows;

    const minRow = scanAllRows ? 0 : rawMinRow;
    const maxRow = scanAllRows ? this.rows - 1 : rawMaxRow;
    const minCol = scanAllCols ? 0 : rawMinCol;
    const maxCol = scanAllCols ? this.cols - 1 : rawMaxCol;

    for (let r = minRow; r <= maxRow; r++) {
      const row = scanAllRows ? r : ((r % this.rows) + this.rows) % this.rows;
      const rowOffset = row * this.cols;
      for (let c = minCol; c <= maxCol; c++) {
        const col = scanAllCols ? c : ((c % this.cols) + this.cols) % this.cols;
        const bucket = this.cells[rowOffset + col];
        for (let i = 0; i < bucket.length; i++) {
          const item = bucket[i];
          const ddx = toroidalDelta(wx, item.x, this.width);
          const ddy = toroidalDelta(wy, item.y, this.height);
          if (ddx * ddx + ddy * ddy <= rSq) {
            out.push(item);
          }
        }
      }
    }

    return out;
  }

  queryRadius(x: number, y: number, radius: number): T[] {
    return this.queryRadiusInto(x, y, radius, []);
  }

  private colOf(x: number): number {
    const wrapped = wrapCoord(x, this.width);
    const col = Math.floor(wrapped / this.cellW);
    return col >= this.cols ? this.cols - 1 : col;
  }

  private rowOf(y: number): number {
    const wrapped = wrapCoord(y, this.height);
    const row = Math.floor(wrapped / this.cellH);
    return row >= this.rows ? this.rows - 1 : row;
  }
}
