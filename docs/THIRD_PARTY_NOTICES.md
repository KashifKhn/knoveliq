# Third-party notices

Knoveliq application code and assets are proprietary (see `LICENSE`). The following third-party components retain their own licenses. This list covers direct dependencies and bundled model/font assets; it is a distribution aid, not legal advice. Verify the current license text in each package or model repository before shipping.

## Runtime libraries

| Component | License |
|---|---|
| React, React Native, Expo SDK modules (`expo-*`) | MIT |
| `expo-sqlite` (SQLite; SQLCipher build) | MIT (SQLite is public domain; SQLCipher has its own BSD-style terms) |
| `sqlite-vec` extension | Apache-2.0 |
| `llama.rn` and `llama.cpp` | MIT |
| `whisper.rn` and `whisper.cpp` | MIT |
| `react-native-pdf`, `react-native-blob-util` | MIT |
| `expo-pdf-text-extract` (Android PDFBox) | MIT (PDFBox: Apache-2.0) |
| `@react-native-ml-kit/text-recognition` (Google ML Kit) | Package MIT; Google ML Kit terms apply to the SDK |
| `@noble/ciphers`, `@noble/hashes` | MIT |
| `expo-share-intent` | MIT |
| `react-native-svg` | MIT |
| `react-native-enriched-markdown` | MIT |
| `react-native-safe-area-context`, `react-native-screens` | MIT |
| `@expo/vector-icons` | MIT |
| `buffer` | MIT |

## Fonts

| Font | License |
|---|---|
| Fraunces | SIL Open Font License 1.1 |
| Manrope | SIL Open Font License 1.1 |
| JetBrains Mono | SIL Open Font License 1.1 |

## Model weights

| Model | License |
|---|---|
| SmolLM2 360M Instruct (Q4_K_M) | Apache-2.0 |
| Qwen2.5 1.5B Instruct (Q4_K_M) | Apache-2.0 |
| Whisper Tiny English (F16) | MIT |
| BGE small English v1.5 (Q8_0) | MIT |

Model weights are downloaded by the user and are not redistributed in the APK. Re-check the upstream repository license before bundling or redistributing any weight file.
