import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectFormat, formatForMime, isPdf, MAX_PDF_BYTES, MAX_PDF_PAGES, mimeFor, pageForLocator, pageMarkedText } from '../src/features/library/formats.ts';

test('detects supported document formats by extension', () => {
  assert.equal(detectFormat('notes.txt'), 'text');
  assert.equal(detectFormat('README.md'), 'markdown');
  assert.equal(detectFormat('guide.markdown'), 'markdown');
  assert.equal(detectFormat('Paper.PDF'), 'pdf');
  assert.equal(detectFormat('report.docx'), undefined);
  assert.equal(detectFormat('archive.pdf.zip'), undefined);
});

test('infers a format from a shared file mime type', () => {
  assert.equal(formatForMime('application/pdf'), 'pdf');
  assert.equal(formatForMime('application/pdf; charset=binary'), 'pdf');
  assert.equal(formatForMime('text/plain'), 'text');
  assert.equal(formatForMime('text/markdown'), 'markdown');
  assert.equal(formatForMime('image/png'), undefined);
  assert.equal(formatForMime(null), undefined);
});

test('maps formats to stored mime types', () => {
  assert.equal(mimeFor('text'), 'text/plain');
  assert.equal(mimeFor('markdown'), 'text/markdown');
  assert.equal(mimeFor('pdf'), 'application/pdf');
  assert.equal(isPdf('application/pdf'), true);
  assert.equal(isPdf('text/plain'), false);
  assert.equal(isPdf(undefined), false);
});

test('joins PDF pages with stable page markers and drops blank pages', () => {
  const text = pageMarkedText(['First page body', '  ', 'Third page body']);
  assert.equal(text, '[Page 1]\nFirst page body\n\n[Page 3]\nThird page body');
});

test('exposes bounded PDF limits', () => {
  assert.ok(MAX_PDF_BYTES > 0);
  assert.ok(MAX_PDF_PAGES > 0);
});

test('maps a citation locator to the PDF page marker that precedes it', () => {
  const text = pageMarkedText(['first page text', 'second page text', 'third page text']);
  const third = text.indexOf('third page text');
  assert.equal(pageForLocator(text, 0), 1);
  assert.equal(pageForLocator(text, text.indexOf('second page text')), 2);
  assert.equal(pageForLocator(text, third), 3);
});
