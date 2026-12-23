import { acquireGate, releaseGate } from '@/resources/gate';
import { normalizeTranscript } from './text';
import { beginHeavyWork, endHeavyWork } from '@/resources/activity';

type WhisperResult = { result?: string; isAborted?: boolean };
type WhisperHandle = { stop: () => unknown; promise: Promise<WhisperResult> };
type WhisperContext = {
  transcribe: (filePath: string, options?: { language?: string }) => WhisperHandle;
  release: () => unknown;
};
type WhisperModule = { initWhisper: (input: { filePath: string }) => Promise<WhisperContext> };

export class VoiceError extends Error {
  readonly code: 'unavailable' | 'load' | 'transcribe' | 'empty';

  constructor(code: VoiceError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

let speechSequence = 0;

export async function transcribeWav(input: { modelPath: string; audioPath: string; signal?: AbortSignal }): Promise<string> {
  const owner = `speech:${++speechSequence}`;
  await acquireGate(owner, input.signal);
  try {
    return await transcribe(input);
  } finally {
    releaseGate(owner);
  }
}

async function transcribe(input: { modelPath: string; audioPath: string; signal?: AbortSignal }): Promise<string> {
  let module: WhisperModule;
  try {
    module = require('whisper.rn') as WhisperModule;
  } catch {
    throw new VoiceError('unavailable', 'Speech recognition needs the Knoveliq native build.');
  }

  beginHeavyWork();
  try {
    let context: WhisperContext;
    try {
      context = await module.initWhisper({ filePath: input.modelPath });
    } catch {
      throw new VoiceError('load', 'The speech model could not be loaded.');
    }

    try {
      const handle = context.transcribe(input.audioPath, { language: 'en' });
      const onAbort = () => {
        try {
          void Promise.resolve(handle.stop()).catch(() => undefined);
        } catch {
          return;
        }
      };
      input.signal?.addEventListener('abort', onAbort, { once: true });
      try {
        const { result, isAborted } = await handle.promise;
        if (isAborted) throw new VoiceError('transcribe', 'Transcription was stopped.');
        const text = normalizeTranscript(result ?? '');
        if (!text) throw new VoiceError('empty', 'No speech was recognized in this audio.');
        return text;
      } finally {
        input.signal?.removeEventListener('abort', onAbort);
      }
    } catch (error) {
      if (error instanceof VoiceError) throw error;
      throw new VoiceError('transcribe', 'Could not transcribe this audio file.');
    } finally {
      await Promise.resolve(context.release()).catch(() => undefined);
    }
  } finally {
    endHeavyWork();
  }
}
