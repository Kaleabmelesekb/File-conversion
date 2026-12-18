// What each tool page says. The code that does the work lives in src/assets/tools/<id>.js.
// `takes` decides which tools the home page offers after a drop: pdf, image or both.

export const categories = [
  { id: 'organize', name: 'Organize', blurb: 'Change which pages are in a file, and in what order.' },
  { id: 'optimize', name: 'Optimize', blurb: 'Make a file smaller.' },
  { id: 'convert', name: 'Convert', blurb: 'Move between PDF, images and text.' },
  { id: 'edit', name: 'Edit and review', blurb: 'Mark up, sign and check pages.' },
];

export const tools = [
  {
    id: 'merge', slug: 'merge-pdf', category: 'organize', takes: ['pdf'],
    name: 'Merge PDF', short: 'Join several PDFs into one file, in the order you choose.',
    title: 'Merge PDF files online, free and private',
    desc: 'Combine PDF files into one document. Drag to reorder. Nothing is uploaded: the merge happens in your browser.',
    steps: ['Add two or more PDF files.', 'Drag them into the order you want.', 'Press Merge PDF and download the result.'],
    faq: [
      ['Is there a limit on files or size?', 'No limit is set by this site. Very large files depend on your device memory, because the work happens on your device.'],
      ['Are my files uploaded?', 'No. The files are read and joined inside your browser tab. Close the tab and they are gone.'],
    ],
  },
  {
    id: 'split', slug: 'split-pdf', category: 'organize', takes: ['pdf'],
    name: 'Split PDF', short: 'Cut a PDF into several files by page range, or one page each.',
    title: 'Split a PDF into separate files, free and private',
    desc: 'Split a PDF by page ranges, every N pages, or into single pages. Runs in your browser, nothing is uploaded.',
    steps: ['Add one PDF.', 'Choose ranges such as 1-3, 4-9, or one page per file.', 'Press Split PDF and download a ZIP or single files.'],
    faq: [
      ['How do I write ranges?', 'Separate groups with commas. "1-3, 4-9, 10-" makes three files. A dash with no end means to the last page.'],
      ['Do I get one download?', 'Yes. When there are several files you get a ZIP with all of them, and each file can also be saved on its own.'],
    ],
  },
  {
    id: 'remove', slug: 'remove-pdf-pages', category: 'organize', takes: ['pdf'],
    name: 'Remove pages', short: 'Delete the pages you do not want.',
    title: 'Remove pages from a PDF, free and private',
    desc: 'Delete pages from a PDF by number or range. Your file stays on your device.',
    steps: ['Add one PDF.', 'Type the pages to delete, such as 2, 5-7.', 'Press Remove pages and download.'],
    faq: [
      ['Can I undo it?', 'Your original file is never changed. The tool makes a new file, so you can try again with other pages.'],
      ['Can I see the pages first?', 'Use Organize PDF to see every page as a picture and delete the ones you pick.'],
    ],
  },
  {
    id: 'extract', slug: 'extract-pdf-pages', category: 'organize', takes: ['pdf'],
    name: 'Extract pages', short: 'Keep only the pages you name, in the order you type them.',
    title: 'Extract pages from a PDF, free and private',
    desc: 'Pull selected pages out of a PDF into a new file. Works in your browser, nothing is uploaded.',
    steps: ['Add one PDF.', 'Type the pages to keep, such as 1, 4-6, 9.', 'Press Extract pages and download.'],
    faq: [
      ['Does the order I type matter?', 'Yes. "5, 1-3" puts page 5 first, then pages 1 to 3.'],
      ['Is the quality changed?', 'No. Pages are copied as they are, so text stays text and images stay sharp.'],
    ],
  },
  {
    id: 'organize', slug: 'organize-pdf', category: 'organize', takes: ['pdf'],
    name: 'Organize PDF', short: 'See every page. Reorder, rotate, delete or add blank pages.',
    title: 'Organize PDF pages: reorder, rotate and delete',
    desc: 'See all pages of a PDF as pictures. Drag to reorder, rotate or delete pages, add blank pages. Private, in your browser.',
    steps: ['Add one PDF and wait for the page pictures.', 'Drag pages to reorder. Use the buttons to rotate, delete or add a blank page.', 'Press Save PDF.'],
    faq: [
      ['How do I move a page on a phone?', 'Use the arrow buttons under each page. Dragging works with a mouse.'],
      ['Does it work on big files?', 'Pictures are drawn small and one at a time, so a few hundred pages are fine on most phones.'],
    ],
  },
  {
    id: 'compress', slug: 'compress-pdf', category: 'optimize', takes: ['pdf'],
    name: 'Compress PDF', short: 'Make a PDF smaller. Choose to keep text or squeeze harder.',
    title: 'Compress a PDF online, free and private',
    desc: 'Reduce PDF file size in your browser. Keep selectable text, or squeeze scans and photos much harder.',
    steps: ['Add one PDF.', 'Choose Keep text, or Smaller file for scans and photo-heavy files.', 'Press Compress PDF. You see the new size before you download.'],
    faq: [
      ['What is the difference between the two modes?', 'Keep text rewrites the file more compactly without touching pages, so savings are small. Smaller file turns each page into a compressed picture, which can shrink scans a lot but makes text unselectable.'],
      ['What if the result is bigger?', 'Then the tool tells you and gives you your original back. It never hands you a worse file silently.'],
    ],
  },
  {
    id: 'jpg2pdf', slug: 'jpg-to-pdf', category: 'convert', takes: ['image'],
    name: 'JPG to PDF', short: 'Turn photos and images into one PDF.',
    title: 'JPG to PDF converter, free and private',
    desc: 'Convert JPG, PNG and WebP images into a PDF. Choose page size and margins. Done in your browser.',
    steps: ['Add your images.', 'Drag them into order and choose a page size.', 'Press Create PDF and download.'],
    faq: [
      ['Are my photos rotated correctly?', 'Yes. The tool reads the camera rotation stored in the photo, so portrait photos stay upright.'],
      ['Is the quality reduced?', 'Normal JPG photos are placed into the PDF as they are. Other formats are converted without visible loss.'],
    ],
  },
  {
    id: 'scan', slug: 'scan-to-pdf', category: 'convert', takes: ['image'],
    name: 'Scan to PDF', short: 'Photograph paper pages with your phone camera and make a PDF.',
    title: 'Scan documents to PDF with your phone camera',
    desc: 'Take photos of paper pages and turn them into one PDF. Works in the phone browser. Nothing is uploaded.',
    steps: ['Open this page on your phone and press Take photos.', 'Add every page, then put them in order.', 'Press Create PDF and share or save the file.'],
    faq: [
      ['Does it straighten or crop the page?', 'Not yet. Place the paper flat, fill the frame, and use good light for the best result.'],
      ['Can I add photos from my gallery?', 'Yes. After the first photo, use Add more and pick from the camera or your gallery.'],
    ],
  },
  {
    id: 'pdf2jpg', slug: 'pdf-to-jpg', category: 'convert', takes: ['pdf'],
    name: 'PDF to JPG', short: 'Save every page of a PDF as an image.',
    title: 'PDF to JPG converter, free and private',
    desc: 'Turn PDF pages into JPG or PNG images in your browser. Pick quality and pages. Nothing is uploaded.',
    steps: ['Add one PDF.', 'Choose the pages, image type and sharpness.', 'Press Convert and download a ZIP of images.'],
    faq: [
      ['Which sharpness should I pick?', '150 dpi is good for screens. Use 220 dpi or more if you will print the image.'],
      ['Are fonts drawn correctly?', 'Fonts inside the PDF are used. If a PDF names a font it does not include, a close standard font is used.'],
    ],
  },
  {
    id: 'pdf2text', slug: 'pdf-to-text', category: 'convert', takes: ['pdf'],
    name: 'PDF to text', short: 'Pull the plain text out of a PDF.',
    title: 'PDF to text converter, free and private',
    desc: 'Extract plain text from a PDF into a .txt file. Runs in your browser.',
    steps: ['Add one PDF.', 'Press Extract text.', 'Download the .txt file.'],
    faq: [
      ['Why is the text empty?', 'Scanned PDFs are pictures of pages and hold no text. They need OCR, which this tool does not do yet.'],
      ['Is layout kept?', 'Reading order and line breaks are kept as well as possible. Columns and tables become plain lines.'],
    ],
  },
  {
    id: 'rotate', slug: 'rotate-pdf', category: 'edit', takes: ['pdf'],
    name: 'Rotate PDF', short: 'Turn all pages, or chosen pages, by 90, 180 or 270 degrees.',
    title: 'Rotate PDF pages, free and private',
    desc: 'Rotate every page or just some pages of a PDF and save it permanently. Runs in your browser.',
    steps: ['Add one or more PDFs.', 'Choose the turn and which pages.', 'Press Rotate PDF and download.'],
    faq: [
      ['Is the rotation saved in the file?', 'Yes. The new file opens turned the same way in every viewer.'],
      ['Can I rotate only some pages?', 'Yes. Type page numbers such as 2, 4-6, or leave all pages.'],
    ],
  },
  {
    id: 'numbers', slug: 'add-page-numbers', category: 'edit', takes: ['pdf'],
    name: 'Add page numbers', short: 'Stamp page numbers in any corner or the centre.',
    title: 'Add page numbers to a PDF, free and private',
    desc: 'Number the pages of a PDF. Choose position, format, start number and size. Private, in your browser.',
    steps: ['Add one PDF.', 'Choose the position and format.', 'Press Add numbers and download.'],
    faq: [
      ['Can I skip the cover page?', 'Yes. Set the first page to number. Page 2 starts counting at your start number.'],
      ['Do rotated pages get upright numbers?', 'Yes. Numbers follow the way the page is shown.'],
    ],
  },
  {
    id: 'watermark', slug: 'add-watermark', category: 'edit', takes: ['pdf'],
    name: 'Add watermark', short: 'Put text such as DRAFT or CONFIDENTIAL across the pages.',
    title: 'Add a text watermark to a PDF, free and private',
    desc: 'Stamp a text watermark on every page of a PDF. Choose size, angle, colour and see-through level. Private.',
    steps: ['Add one PDF.', 'Type the text and choose how it looks.', 'Press Add watermark and download.'],
    faq: [
      ['Can the watermark be removed later?', 'The text is drawn on the page. Someone with a PDF editor may cover or remove it, so do not rely on it for security.'],
      ['Can I repeat it across the page?', 'Yes. Choose Repeat in the layout list.'],
    ],
  },
  {
    id: 'crop', slug: 'crop-pdf', category: 'edit', takes: ['pdf'],
    name: 'Crop PDF', short: 'Trim margins from every page.',
    title: 'Crop PDF margins, free and private',
    desc: 'Trim the edges of every page of a PDF. Watch the crop on a preview. Runs in your browser.',
    steps: ['Add one PDF.', 'Enter how much to cut from each edge. The preview shows the result.', 'Press Crop PDF and download.'],
    faq: [
      ['Is the cut-off area deleted?', 'No. The page is cropped, not rewritten. The hidden edge stays inside the file, so do not use this to hide private information. Use a redaction tool for that.'],
      ['Which unit is used?', 'Millimetres.'],
    ],
  },
  {
    id: 'sign', slug: 'sign-pdf', category: 'edit', takes: ['pdf'],
    name: 'Sign PDF', short: 'Draw, type or upload a signature and place it on a page.',
    title: 'Sign a PDF online, free and private',
    desc: 'Add your signature to a PDF. Draw it, type it, or upload an image, then place it on the page. Nothing is uploaded.',
    steps: ['Add one PDF.', 'Make your signature, then click on the page to place it.', 'Press Save signed PDF.'],
    faq: [
      ['Is this a legally binding signature?', 'This adds the picture of a signature. Whether that is enough depends on the document and the law where you are. It is not a certified digital signature.'],
      ['Is my signature stored?', 'No. It exists only in this tab until you close it.'],
    ],
  },
  {
    id: 'compare', slug: 'compare-pdf', category: 'edit', takes: ['pdf'],
    name: 'Compare PDF', short: 'See what text changed between two versions.',
    title: 'Compare two PDF files and see text changes',
    desc: 'Find added and removed text between two PDFs, page by page. Runs in your browser.',
    steps: ['Add the old PDF and the new PDF.', 'Press Compare.', 'Read the changes: red was removed, green was added.'],
    faq: [
      ['Does it compare pictures and layout?', 'No. It compares text only.'],
      ['Which file is "old"?', 'The first file in the list. Use the arrows to swap them.'],
    ],
  },
];

export const byId = Object.fromEntries(tools.map((t) => [t.id, t]));
