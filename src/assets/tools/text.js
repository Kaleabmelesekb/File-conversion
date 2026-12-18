// Reading text out of a PDF, shared by PDF to text and Compare.
export async function pageLines(doc, number) {
  const page = await doc.getPage(number);
  const content = await page.getTextContent();
  const lines = [];
  let line = '';
  let lastY = null;
  for (const item of content.items) {
    if (!('str' in item)) continue;
    const y = item.transform?.[5];
    if (lastY !== null && y !== undefined && Math.abs(y - lastY) > 2 && line.trim()) {
      lines.push(line.trim());
      line = '';
    }
    line += item.str;
    if (y !== undefined) lastY = y;
    if (item.hasEOL) {
      if (line.trim()) lines.push(line.trim());
      line = '';
    }
  }
  if (line.trim()) lines.push(line.trim());
  page.cleanup();
  return lines.map((l) => l.replace(/\s+/g, ' '));
}
