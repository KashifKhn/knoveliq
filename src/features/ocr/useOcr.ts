import { useCallback, useState } from 'react';
import { getDocumentAsync } from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { OcrError, recognizeImage } from './recognize';
import { importOcrText } from './import';
import { discardCachedFile, stageCachedFile } from '@/features/media-cache';

export type OcrState =
  | { status: 'idle' }
  | { status: 'picking' }
  | { status: 'recognizing'; fileName: string }
  | { status: 'ready'; fileName: string; text: string }
  | { status: 'error'; fileName?: string; message: string }
  | { status: 'importing'; fileName: string; text: string }
  | { status: 'imported'; fileName: string; documentId: number; duplicate: boolean };

export function useOcr() {
  const [state, setState] = useState<OcrState>({ status: 'idle' });

  const pick = useCallback(async () => {
    if (state.status === 'picking' || state.status === 'recognizing' || state.status === 'importing') return;
    setState({ status: 'picking' });
    let uri: string | undefined;
    try {
      const response = await getDocumentAsync({ type: ['image/*'], copyToCacheDirectory: true });
      if (response.canceled) { setState({ status: 'idle' }); return; }
      const asset = response.assets[0];
      if (!asset) { setState({ status: 'error', message: 'No image was returned by the picker.' }); return; }
      uri = await stageCachedFile(asset.uri);
      const fileName = asset.name || 'Scanned image';
      setState({ status: 'recognizing', fileName });
      const text = await recognizeImage(uri ?? asset.uri);
      setState({ status: 'ready', fileName, text });
    } catch (error) {
      setState({ status: 'error', message: error instanceof OcrError ? error.message : 'Could not read that image.' });
    } finally {
      discardCachedFile(uri);
    }
  }, [state.status]);

  const capture = useCallback(async () => {
    if (state.status === 'picking' || state.status === 'recognizing' || state.status === 'importing') return;
    setState({ status: 'picking' });
    let uri: string | undefined;
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setState({ status: 'error', message: 'Camera permission is required to take a photo.' });
        return;
      }
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9, allowsEditing: false });
      if (result.canceled) { setState({ status: 'idle' }); return; }
      const asset = result.assets[0];
      if (!asset) { setState({ status: 'error', message: 'No photo was returned by the camera.' }); return; }
      uri = await stageCachedFile(asset.uri);
      const fileName = asset.fileName || 'Camera photo';
      setState({ status: 'recognizing', fileName });
      const text = await recognizeImage(uri ?? asset.uri);
      setState({ status: 'ready', fileName, text });
    } catch (error) {
      setState({ status: 'error', message: error instanceof OcrError ? error.message : 'Could not read that photo.' });
    } finally {
      discardCachedFile(uri);
    }
  }, [state.status]);

  const updateText = useCallback((text: string) => {
    setState((current) => current.status === 'ready' || current.status === 'importing' ? { ...current, text } : current);
  }, []);

  const importText = useCallback(async (localOnly: boolean) => {
    if (state.status !== 'ready') return;
    setState({ status: 'importing', fileName: state.fileName, text: state.text });
    try {
      const documentId = await importOcrText({ fileName: state.fileName, text: state.text, localOnly });
      setState({ status: 'imported', fileName: state.fileName, documentId, duplicate: documentId === 0 });
    } catch (error) {
      setState({ status: 'error', fileName: state.fileName, message: error instanceof Error ? error.message : 'Could not import the recognized text.' });
    }
  }, [state]);

  const reset = useCallback(() => setState({ status: 'idle' }), []);

  return { state, pick, capture, updateText, importText, reset };
}
