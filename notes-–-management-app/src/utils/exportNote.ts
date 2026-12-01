import { jsPDF } from 'jspdf';
import type { Note } from '../types';

function htmlToCleanText(html: string): string {
  const div = document.createElement('div');
  div.innerHTML = html;
  const text = div.textContent || div.innerText || '';
  return text.replace(/\n{3,}/g, '\n\n').trim();
}

function safeFileName(title: string, ext: string): string {
  const clean = (title || 'note')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${clean || 'note'}.${ext}`;
}

export function exportNoteAsTxt(note: Pick<Note, 'title' | 'content' | 'category' | 'tags' | 'updatedAt'>): void {
  const body = htmlToCleanText(note.content);
  const tagLine = note.tags.length > 0 ? `Tags: ${note.tags.map((t) => `#${t}`).join(', ')}\n` : '';
  const dateLine = `Updated: ${new Date(note.updatedAt).toLocaleString()}\n`;
  const text = `${note.title || 'Untitled Note'}\nCategory: ${note.category}\n${tagLine}${dateLine}\n${'-'.repeat(40)}\n\n${body}\n`;

  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeFileName(note.title, 'txt');
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportNoteAsPdf(note: Pick<Note, 'title' | 'content' | 'category' | 'tags' | 'updatedAt'>): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 56;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  const titleLines = doc.splitTextToSize(note.title || 'Untitled Note', maxWidth) as string[];
  doc.text(titleLines, margin, y);
  y += titleLines.length * 22 + 8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 120);
  const meta = [
    `Category: ${note.category}`,
    `Updated: ${new Date(note.updatedAt).toLocaleDateString()}`,
    note.tags.length > 0 ? `Tags: ${note.tags.map((t) => `#${t}`).join(' ')}` : '',
  ]
    .filter(Boolean)
    .join('  •  ');
  doc.text(meta, margin, y);
  y += 18;

  doc.setDrawColor(220, 215, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 22;

  doc.setFontSize(11.5);
  doc.setTextColor(30, 27, 46);
  const body = htmlToCleanText(note.content) || '(Empty note)';
  const lines = doc.splitTextToSize(body, maxWidth) as string[];

  for (const line of lines) {
    if (y > pageHeight - 54) {
      doc.addPage();
      y = 54;
    }
    doc.text(line, margin, y);
    y += 17;
  }

  doc.save(safeFileName(note.title, 'pdf'));
}
