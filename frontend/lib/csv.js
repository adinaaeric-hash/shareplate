// Spreadsheet export. `columns` is [[heading, (row) => value], ...].
// Cells that start with = + - @ are prefixed with an apostrophe so Excel never runs them as a formula.
function cell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text))) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows, columns) {
  const lines = [columns.map(([heading]) => cell(heading)).join(',')];
  rows.forEach((row) => lines.push(columns.map(([, get]) => cell(get(row))).join(',')));
  return lines.join('\r\n');
}

export function downloadCsv(filename, text) {
  const blob = new Blob(['﻿', text], { type: 'text/csv;charset=utf-8' });   // the BOM lets Excel read Urdu and accents
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
