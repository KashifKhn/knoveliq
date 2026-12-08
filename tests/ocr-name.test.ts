import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ocrDocumentName } from '../src/features/ocr/naming.ts';

test('OCR names are derived from the image file name', () => {
  assert.equal(ocrDocumentName('receipt.jpg'), 'receipt (OCR).txt');
  assert.equal(ocrDocumentName('scan.PNG'), 'scan (OCR).txt');
  assert.equal(ocrDocumentName('no-extension'), 'no-extension (OCR).txt');
});

test('OCR names fall back safely for blank or long names', () => {
  assert.equal(ocrDocumentName('   .png'), 'Scanned image (OCR).txt');
  assert.equal(ocrDocumentName(`${'a'.repeat(300)}.jpg`).length, ' (OCR).txt'.length + 200);
});
