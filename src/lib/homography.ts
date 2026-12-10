type Pt = readonly [number, number]

/**
 * CSS matrix3d that maps the four `src` points onto the four `dst` points
 * (a perspective warp; use with transform-origin 0 0). Used to flatten a face
 * of a book photographed at an angle.
 */
export function quadToQuad(src: readonly Pt[], dst: readonly Pt[]): string {
  const A: number[][] = []
  src.forEach(([x, y], i) => {
    const [u, v] = dst[i]
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u])
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v])
  })
  // Gauss-Jordan elimination with partial pivoting.
  for (let col = 0; col < 8; col++) {
    let p = col
    for (let r = col + 1; r < 8; r++) if (Math.abs(A[r][col]) > Math.abs(A[p][col])) p = r
    ;[A[col], A[p]] = [A[p], A[col]]
    for (let r = 0; r < 8; r++) {
      if (r === col) continue
      const f = A[r][col] / A[col][col]
      for (let k = col; k < 9; k++) A[r][k] -= f * A[col][k]
    }
  }
  const [a, b, c, d, e, f, g, h] = A.map((row, i) => row[8] / row[i])
  return `matrix3d(${[a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, 1].join(',')})`
}
