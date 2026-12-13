// The printable certificate (a stand-alone A4 page the browser can print or save as a PDF)
const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// A stand-alone A4 page. The browser's Print window can save it as a PDF.
export function certificateHtml({ name, boxes, meals, ngos, donations, date }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>SharePlate Impact Certificate</title>
<style>
@page { size: A4 landscape; margin: 0; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Georgia, 'Times New Roman', serif; color: #3b2a1e; background: #e9dccd; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: 3mm 5mm; padding: 4mm 6mm; background: #3b2a1e; color: #fbf1e4; font: 14px/1.4 sans-serif; position: sticky; top: 0; }
.bar button { border: 0; border-radius: 8px; padding: 9px 18px; font: 700 14px sans-serif; cursor: pointer; background: #c8502a; color: #fff; }
.bar .hint { opacity: .85; }
.paper { margin: 6mm auto; width: 297mm; box-shadow: 0 2mm 8mm rgba(0,0,0,.25); }
@media print { body { background: #fff; } .bar { display: none; } .paper { margin: 0; box-shadow: none; } }
.sheet { width: 297mm; height: 210mm; padding: 14mm; background: #fbf1e4; }
.frame { height: 100%; border: 3mm double #a8522a; padding: 12mm 16mm; text-align: center; display: flex; flex-direction: column; justify-content: space-between; }
.brand { letter-spacing: .3em; text-transform: uppercase; font: 700 12pt sans-serif; color: #a8522a; }
h1 { margin: 4mm 0 0; font-size: 34pt; }
.lead { font-size: 14pt; margin: 0; }
.name { font-size: 30pt; font-style: italic; border-bottom: .4mm solid #a8522a; display: inline-block; padding: 0 12mm 1mm; margin: 2mm 0; }
.stats { display: flex; justify-content: center; gap: 14mm; }
.stat b { display: block; font-size: 28pt; color: #a8522a; }
.stat span { font: 600 10pt sans-serif; text-transform: uppercase; letter-spacing: .1em; }
.foot { display: flex; justify-content: space-between; align-items: flex-end; font: 11pt sans-serif; }
.sign { border-top: .3mm solid #3b2a1e; padding-top: 1.5mm; min-width: 60mm; }
</style></head><body><div class="bar"><button type="button" onclick="window.print()">Save as PDF / Print</button><span class="hint">In the window that opens, set <b>Destination</b> to <b>Save as PDF</b>, then click Save.</span></div><div class="paper"><div class="sheet"><div class="frame">
<div><div class="brand">SharePlate</div><h1>Certificate of Impact</h1></div>
<div><p class="lead">This certificate is proudly presented to</p><div class="name">${escapeHtml(name)}</div>
<p class="lead">for sharing surplus food with people who need it, and for helping reduce food waste.</p></div>
<div class="stats">
<div class="stat"><b>${escapeHtml(meals)}</b><span>Meals provided</span></div>
<div class="stat"><b>${escapeHtml(boxes)}</b><span>Boxes donated</span></div>
<div class="stat"><b>${escapeHtml(donations)}</b><span>Completed donations</span></div>
<div class="stat"><b>${escapeHtml(ngos)}</b><span>NGOs helped</span></div></div>
<div class="foot"><div>${escapeHtml(date)}</div><div class="sign">SharePlate team</div></div>
</div></div></div></body></html>`;
}
