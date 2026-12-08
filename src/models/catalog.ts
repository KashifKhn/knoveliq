export type ModelPurpose = 'generation' | 'embedding' | 'speech';
export type PromptTemplate = 'chatml' | 'llama3';

export type CatalogEntry = {
  id: string;
  name: string;
  purpose: ModelPurpose;
  url: string;
  size: number;
  sha256: string;
  license: string;
  quantization: string;
  template: PromptTemplate;
  context: number;
  minRamGB: number;
  embeddingDim?: number;
  description: string;
};

export const modelCatalog: readonly CatalogEntry[] = [
  {
    id: 'smollm2-360m-instruct-q4km',
    name: 'SmolLM2 360M Instruct',
    purpose: 'generation',
    url: 'https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/resolve/main/SmolLM2-360M-Instruct-Q4_K_M.gguf',
    size: 270590880,
    sha256: '2fa3f013dcdd7b99f9b237717fa0b12d75bbb89984cc1274be1471a465bac9c2',
    license: 'Apache-2.0',
    quantization: 'Q4_K_M',
    template: 'chatml',
    context: 4096,
    minRamGB: 4,
    description: 'Small general assistant. Fast on modest phones; a light starting model.',
  },
  {
    id: 'qwen25-1.5b-instruct-q4km',
    name: 'Qwen2.5 1.5B Instruct',
    purpose: 'generation',
    url: 'https://huggingface.co/bartowski/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/Qwen2.5-1.5B-Instruct-Q4_K_M.gguf',
    size: 986048768,
    sha256: '1adf0b11065d8ad2e8123ea110d1ec956dab4ab038eab665614adba04b6c3370',
    license: 'Apache-2.0',
    quantization: 'Q4_K_M',
    template: 'chatml',
    context: 4096,
    minRamGB: 6,
    description: 'Stronger answers, slower and larger. Needs a device with more memory.',
  },
  {
    id: 'whisper-tiny-en',
    name: 'Whisper Tiny English',
    purpose: 'speech',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.en.bin',
    size: 77704715,
    sha256: '921e4cf8686fdd993dcd081a5da5b6c365bfde1162e72b08d75ac75289920b1f',
    license: 'MIT',
    quantization: 'F16',
    template: 'chatml',
    context: 0,
    minRamGB: 2,
    description: 'Offline English speech recognition with whisper.cpp. Transcribes WAV audio on this device.',
  },
  {
    id: 'bge-small-en-v15-q8',
    name: 'BGE small English v1.5',
    purpose: 'embedding',
    url: 'https://huggingface.co/ChristianAzinn/bge-small-en-v1.5-gguf/resolve/main/bge-small-en-v1.5.Q8_0.gguf',
    size: 36806944,
    sha256: 'ec38e8da142596baa913124ae50550de284b6916bf59577ef2f0cb9660c2f514',
    license: 'MIT',
    quantization: 'Q8_0',
    template: 'chatml',
    context: 512,
    minRamGB: 2,
    embeddingDim: 384,
    description: 'Enables semantic search and grounded answers over your library.',
  },
];

export function catalogEntry(id: string): CatalogEntry | undefined {
  return modelCatalog.find((entry) => entry.id === id);
}
