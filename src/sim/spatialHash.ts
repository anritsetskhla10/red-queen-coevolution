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
    const centerCol = this.colOf(x);
    const centerRow = this.rowOf(y);
    const colSpan = Math.ceil(radius / this.cellW);
    const rowSpan = Math.ceil(radius / this.cellH);

    const scanAllCols = colSpan * 2 + 1 >= this.cols;
    const scanAllRows = rowSpan * 2 + 1 >= this.rows;

    const minDy = scanAllRows ? 0 : -rowSpan;
    const maxDy = scanAllRows ? this.rows - 1 : rowSpan;
    const minDx = scanAllCols ? 0 : -colSpan;
    const maxDx = scanAllCols ? this.cols - 1 : colSpan;

    for (let dy = minDy; dy <= maxDy; dy++) {
      const row = scanAllRows ? dy : ((centerRow + dy) % this.rows + this.rows) % this.rows;
      const rowOffset = row * this.cols;
      for (let dx = minDx; dx <= maxDx; dx++) {
        const col = scanAllCols ? dx : ((centerCol + dx) % this.cols + this.cols) % this.cols;
        const bucket = this.cells[rowOffset + col];
        for (let i = 0; i < bucket.length; i++) {
          const item = bucket[i];
          const ddx = toroidalDelta(x, item.x, this.width);
          const ddy = toroidalDelta(y, item.y, this.height);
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
