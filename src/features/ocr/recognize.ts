import { acquireGate, releaseGate } from '@/resources/gate';

import { beginHeavyWork, endHeavyWork } from '@/resources/activity';

type RecognitionResult = { text: string };
type TextRecognitionModule = { default: { recognize(uri: string): Promise<RecognitionResult> } };

export class OcrError extends Error {
  readonly code: 'unavailable' | 'empty' | 'read';

  constructor(code: OcrError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

let ocrSequence = 0;

export async function recognizeImage(uri: string): Promise<string> {
  const owner = `ocr:${++ocrSequence}`;
  await acquireGate(owner);
  try {
    return await recognize(uri);
  } finally {
    releaseGate(owner);
  }
}

async function recognize(uri: string): Promise<string> {
  let module: TextRecognitionModule;
  try {
    module = require('@react-native-ml-kit/text-recognition') as TextRecognitionModule;
  } catch {
    throw new OcrError('unavailable', 'Image text recognition needs the Knoveliq native build.');
  }
  beginHeavyWork();
  try {
    const result = await module.default.recognize(uri);
    const text = (result.text ?? '').trim();
    if (!text) throw new OcrError('empty', 'No readable text was found in this image.');
    return text;
  } catch (error) {
    if (error instanceof OcrError) throw error;
    throw new OcrError('read', 'Could not read this image. Try a clearer photo.');
  } finally {
    endHeavyWork();
  }
}
