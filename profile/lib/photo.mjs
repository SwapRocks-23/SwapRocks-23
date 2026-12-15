import sharp from 'sharp';

/**
 * Read the photo, crop it to the face, and turn it into an n x n grid.
 * Each cell is -1 (background, drawn as an empty square) or 0..6 (dark -> light).
 *
 * crop: { left, top, size } as fractions of the photo (size = side of the square crop,
 * as a fraction of the shorter side). backgroundTolerance: how close a colour must be to
 * the edge colour to count as plain background (0 turns this off). A PNG with a
 * transparent background is used as-is: transparent pixels become empty squares.
 */
export async function photoGrid(file, { crop = { left: 0, top: 0, size: 1 }, backgroundTolerance = 0 } = {}, n = 40) {
  const upright = await sharp(file).rotate().toBuffer();
  const meta = await sharp(upright).metadata();
  const side = Math.round(Math.min(meta.width, meta.height) * (crop.size ?? 1));
  const left = Math.min(meta.width - side, Math.max(0, Math.round(meta.width * (crop.left ?? 0))));
  const top = Math.min(meta.height - side, Math.max(0, Math.round(meta.height * (crop.top ?? 0))));

  const { data } = await sharp(upright)
    .extract({ left, top, width: side, height: side })
    .resize(n, n, { fit: 'fill', kernel: 'lanczos3' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const px = (i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2], data[i * 4 + 3]];
  const empty = new Uint8Array(n * n);

  if (meta.hasAlpha) {
    for (let i = 0; i < n * n; i++) if (px(i)[3] < 128) empty[i] = 1;
  } else if (backgroundTolerance > 0) {
    // Flood-fill from the edges through pixels close to the edge colour.
    const border = [];
    for (let k = 0; k < n; k++) border.push(k, (n - 1) * n + k, k * n, k * n + n - 1);
    const med = [0, 1, 2].map((c) => border.map((i) => px(i)[c]).sort((a, b) => a - b)[border.length >> 1]);
    const near = (i) => Math.hypot(...px(i).slice(0, 3).map((v, c) => v - med[c])) <= backgroundTolerance;
    const queue = border.filter(near);
    queue.forEach((i) => (empty[i] = 1));
    while (queue.length) {
      const i = queue.pop(), r = Math.floor(i / n), c = i % n;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const rr = r + dr, cc = c + dc, j = rr * n + cc;
        if (rr >= 0 && rr < n && cc >= 0 && cc < n && !empty[j] && near(j)) {
          empty[j] = 1;
          queue.push(j);
        }
      }
    }
  }

  // Brightness, spread evenly over 7 shades (histogram equalisation) so the face has contrast.
  const lum = (i) => {
    const [r, g, b] = px(i);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const fg = [];
  for (let i = 0; i < n * n; i++) if (!empty[i]) fg.push(lum(i));
  fg.sort((a, b) => a - b);
  const cuts = [1, 2, 3, 4, 5, 6].map((k) => fg[Math.min(fg.length - 1, Math.floor((k / 7) * fg.length))] ?? 0);

  const cells = new Int8Array(n * n);
  for (let i = 0; i < n * n; i++) {
    if (empty[i]) cells[i] = -1;
    else {
      const l = lum(i);
      let lvl = 0;
      while (lvl < 6 && l >= cuts[lvl]) lvl++;
      cells[i] = lvl;
    }
  }
  return { n, cells };
}
