// Put text or pictures on a page by where they appear to the reader.
// Pages can be turned (/Rotate) and can have a crop box, so "bottom centre" on screen is
// not always "bottom centre" in the file. These helpers do that translation in one place.

/** The visible part of the page and how it is turned. */
export function view(page) {
  const box = page.getCropBox();
  const rot = ((page.getRotation().angle % 360) + 360) % 360;
  const turned = rot === 90 || rot === 270;
  return { box, rot, width: turned ? box.height : box.width, height: turned ? box.width : box.height };
}

/** Screen point (origin bottom-left, as the reader sees the page) -> point in the file. */
export function toFile(v, sx, sy) {
  const { box, rot } = v;
  const W = box.width;
  const H = box.height;
  let x;
  let y;
  if (rot === 0) [x, y] = [sx, sy];
  else if (rot === 90) [x, y] = [W - sy, sx];
  else if (rot === 180) [x, y] = [W - sx, H - sy];
  else [x, y] = [sy, H - sx];
  return { x: box.x + x, y: box.y + y };
}

/** Draw text whose baseline starts at screen point (sx, sy), turned `theta` degrees on screen. */
export function drawText(page, font, text, sx, sy, { size, theta = 0, color, opacity = 1, degrees }) {
  const v = view(page);
  const p = toFile(v, sx, sy);
  page.drawText(text, { x: p.x, y: p.y, size, font, color, opacity, rotate: degrees(theta + v.rot) });
}

/** Where a text of width `w` must start so that it is centred on (cx, cy) at angle theta. */
export function centred(cx, cy, w, size, theta) {
  const a = (theta * Math.PI) / 180;
  const half = size * 0.35;
  return {
    x: cx - (w / 2) * Math.cos(a) + half * Math.sin(a),
    y: cy - (w / 2) * Math.sin(a) - half * Math.cos(a),
  };
}

/** Draw an embedded image with its bottom-left corner at screen point (sx, sy). */
export function drawImage(page, image, sx, sy, width, height, degrees) {
  const v = view(page);
  const p = toFile(v, sx, sy);
  page.drawImage(image, { x: p.x, y: p.y, width, height, rotate: degrees(v.rot) });
}

/** A friendly error when the standard font cannot draw the typed text. */
export function checkLatin(font, text) {
  try {
    font.widthOfTextAtSize(text, 10);
  } catch {
    return false;
  }
  return true;
}
