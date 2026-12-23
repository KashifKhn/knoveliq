import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getDocumentAsync } from 'expo-document-picker';
import { workspace } from '@/database/workspace';
import { catalogEntry } from '@/models/catalog';
import { discardCachedFile, stageCachedFile } from '@/features/media-cache';
import { trackAbortable } from '@/resources/cancellation';
import { VoiceError, transcribeWav } from './transcribe';

type SpeechModel = { id: string; name: string; path: string };

export type VoiceState =
  | { status: 'idle' }
  | { status: 'picking' }
  | { status: 'transcribing'; fileName: string }
  | { status: 'ready'; fileName: string; text: string }
  | { status: 'error'; message: string };

export function useVoice() {
  const [model, setModel] = useState<SpeechModel | null>(null);
  const [modelLoading, setModelLoading] = useState(true);
  const [state, setState] = useState<VoiceState>({ status: 'idle' });
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => { controllerRef.current?.abort(); }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    setModelLoading(true);
    void (async () => {
      try {
        const installed = await workspace.models.list();
        const speech = installed.find((row) => row.purpose === 'speech');
        if (!active) return;
        setModel(speech ? { id: speech.id, name: catalogEntry(speech.id)?.name ?? speech.id, path: speech.path } : null);
      } catch {
        if (active) setModel(null);
      } finally {
        if (active) setModelLoading(false);
      }
    })();
    return () => { active = false; };
  }, []));

  const pick = useCallback(async () => {
    if (!model || state.status === 'picking' || state.status === 'transcribing') return;
    setState({ status: 'picking' });
    let uri: string | undefined;
    try {
      const response = await getDocumentAsync({ type: ['audio/wav', 'audio/x-wav', 'audio/*'], copyToCacheDirectory: true });
      if (response.canceled) { setState({ status: 'idle' }); return; }
      const asset = response.assets[0];
      if (!asset) { setState({ status: 'error', message: 'No audio file was returned.' }); return; }
      uri = await stageCachedFile(asset.uri);
      const fileName = asset.name || 'Audio file';
      setState({ status: 'transcribing', fileName });
      const controller = new AbortController();
      controllerRef.current = controller;
      const untrack = trackAbortable(controller);
      try {
        const text = await transcribeWav({ modelPath: model.path, audioPath: uri ?? asset.uri, signal: controller.signal });
        setState({ status: 'ready', fileName, text });
      } finally {
        untrack();
      }
    } catch (error) {
      setState({ status: 'error', message: error instanceof VoiceError ? error.message : 'Could not transcribe this audio.' });
    } finally {
      controllerRef.current = null;
      discardCachedFile(uri);
    }
  }, [model, state.status]);

  const stop = useCallback(() => {
    controllerRef.current?.abort();
  }, []);

  const updateText = useCallback((text: string) => {
    setState((current) => current.status === 'ready' ? { ...current, text } : current);
  }, []);

  const reset = useCallback(() => setState({ status: 'idle' }), []);

  const startChat = useCallback(async (text: string): Promise<number | null> => {
    const trimmed = text.trim();
    if (!trimmed) return null;
    const title = `Voice · ${new Date().toLocaleString()}`.slice(0, 60);
    return workspace.chats.create({ title, mode: 'general' }).catch(() => null);
  }, []);

  const saveNote = useCallback(async (text: string): Promise<boolean> => {
    const trimmed = text.trim();
    if (!trimmed) return false;
    try {
      await workspace.notes.create(`Voice transcript · ${new Date().toLocaleString()}`.slice(0, 80), trimmed);
      return true;
    } catch {
      return false;
    }
  }, []);

  return { model, modelLoading, state, pick, stop, updateText, reset, startChat, saveNote };
}
