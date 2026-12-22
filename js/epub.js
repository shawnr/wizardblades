// A small EPUB 3 writer with no dependencies: a store-only zip holding the few files an e-reader
// needs. Used by the Tomes of History (js/play/tomes.js); tests/api/epub.spec.js checks the zip.
const CRC = Array.from({length:256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export const crc32 = b => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const enc = s => new TextEncoder().encode(s);

// files: [{name, data: Uint8Array}], stored without compression; an EPUB's mimetype must come first
export function zip(files){
  const parts = [], dir = []; let off = 0;
  for (const f of files){
    const name = enc(f.name), crc = crc32(f.data), n = f.data.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, name.length, true);
    parts.push(new Uint8Array(h.buffer), name, f.data);
    const d = new DataView(new ArrayBuffer(46));
    d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint32(16, crc, true); d.setUint32(20, n, true); d.setUint32(24, n, true); d.setUint16(28, name.length, true); d.setUint32(42, off, true);
    dir.push(new Uint8Array(d.buffer), name);
    off += 30 + name.length + n;
  }
  const size = dir.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  const all = [...parts, ...dir, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((s, x) => s + x.length, 0));
  let at = 0; for (const x of all){ out.set(x, at); at += x.length; }
  return out;
}

export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// the little Markdown the Archivist writes: # and ## headings, > quotations, *emphasis*, paragraphs
export function html(md){
  const inline = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return md.split(/\n+/).map(l => l.trim()).filter(Boolean).map(l =>
    l.startsWith('## ') ? `<h2>${inline(l.slice(3))}</h2>` : l.startsWith('# ') ? `<h1>${inline(l.slice(2))}</h1>` :
    l.startsWith('> ') ? `<blockquote><p>${inline(l.slice(2))}</p></blockquote>` : `<p>${inline(l)}</p>`).join('\n');
}
const page = (title, body) => `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en-GB"><head><title>${esc(title)}</title><link rel="stylesheet" href="book.css"/></head><body>${body}</body></html>`;
const CSS = 'body{font-family:serif;line-height:1.5;margin:0 5%}h1{text-align:center;margin:2em 0 1em}h2{font-size:1.1em;margin-top:1.6em}'
  + 'blockquote{margin:1em 1.5em;font-style:italic}.title{text-align:center;margin-top:30%}.small{font-size:.85em;font-style:italic}.cover{text-align:center;margin:0}.cover img{max-width:100%;max-height:100%}'
  + 'img{image-rendering:pixelated}.pic{text-align:center;margin:1.2em 0}.pic img{width:100%;max-width:40em}.cap{font-size:.85em;font-style:italic;text-align:center;margin:.3em 0 0}'
  + '.face{float:left;width:4.5em;margin:.2em 1em .5em 0}.who{overflow:hidden;margin:1em 0}.who p{margin:.2em 0}';

// title, author, id (a urn:uuid), chapters [{title, html}], cover (JPEG bytes, optional), images [{name ('img/x.png'), data}]
// that the chapters refer to as src="img/x.png", front [{title, html}] pages before the contents, modified (ISO)
export function epub({title, author, id, chapters, cover = null, images = [], front = [], modified = new Date().toISOString()}){
  const files = [{name:'mimetype', data:enc('application/epub+zip')},
    {name:'META-INF/container.xml', data:enc('<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')},
    {name:'OEBPS/book.css', data:enc(CSS)}];
  if (cover){
    files.push({name:'OEBPS/cover.jpg', data:cover});
    files.push({name:'OEBPS/cover.xhtml', data:enc(page(title, `<div class="cover"><img src="cover.jpg" alt="${esc(title)}"/></div>`))});
  }
  files.push({name:'OEBPS/title.xhtml', data:enc(page(title, `<div class="title"><h1>${esc(title)}</h1><p>${esc(author)}</p></div>`))});
  for (const im of images) files.push({name:`OEBPS/${im.name}`, data:im.data});
  front.forEach((c, i) => files.push({name:`OEBPS/front${i + 1}.xhtml`, data:enc(page(c.title, c.html))}));
  chapters.forEach((c, i) => files.push({name:`OEBPS/ch${i + 1}.xhtml`, data:enc(page(c.title, c.html))}));
  const nav = `<nav epub:type="toc"><h1>Contents</h1><ol>${front.map((c, i) => `<li><a href="front${i + 1}.xhtml">${esc(c.title)}</a></li>`).join('')}${chapters.map((c, i) => `<li><a href="ch${i + 1}.xhtml">${esc(c.title)}</a></li>`).join('')}</ol></nav>`;
  files.push({name:'OEBPS/nav.xhtml', data:enc(page('Contents', nav))});
  const items = chapters.map((c, i) => `<item id="ch${i + 1}" href="ch${i + 1}.xhtml" media-type="application/xhtml+xml"/>`).join('')
    + front.map((c, i) => `<item id="front${i + 1}" href="front${i + 1}.xhtml" media-type="application/xhtml+xml"/>`).join('')
    + images.map((im, i) => `<item id="im${i + 1}" href="${esc(im.name)}" media-type="${im.name.endsWith('.jpg') ? 'image/jpeg' : 'image/png'}"/>`).join('');
  const refs = chapters.map((c, i) => `<itemref idref="ch${i + 1}"/>`).join('');
  const fronts = front.map((c, i) => `<itemref idref="front${i + 1}"/>`).join('');
  const cov = cover ? '<item id="cover" href="cover.jpg" media-type="image/jpeg" properties="cover-image"/><item id="coverpage" href="cover.xhtml" media-type="application/xhtml+xml"/>' : '';
  files.push({name:'OEBPS/book.opf', data:enc(`<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">${esc(id)}</dc:identifier><dc:title>${esc(title)}</dc:title><dc:creator>${esc(author)}</dc:creator><dc:language>en-GB</dc:language><meta property="dcterms:modified">${modified.slice(0, 19)}Z</meta>${cover ? '<meta name="cover" content="cover"/>' : ''}</metadata><manifest><item id="css" href="book.css" media-type="text/css"/><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${cov}<item id="title" href="title.xhtml" media-type="application/xhtml+xml"/>${items}</manifest><spine>${cover ? '<itemref idref="coverpage"/>' : ''}<itemref idref="title"/><itemref idref="nav"/>${fronts}${refs}</spine></package>`)});
  return zip(files);
}
