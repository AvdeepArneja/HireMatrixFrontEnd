import { useState, useEffect, useRef, useCallback } from 'react';

const AUTO_SAVE_INTERVAL_MS = 5000;

export interface UsePersistedCodeOptions {
  /** Unique key for localStorage (e.g. inviteId + questionId) */
  storageKey: string | null;
  /** Initial code when no value is in localStorage */
  initialCode: string;
  /** Called every 5 seconds with current code (e.g. sync to backend) */
  onAutoSave?: (code: string) => void;
  /** Auto-save interval in ms (default 5000) */
  autoSaveIntervalMs?: number;
}

/**
 * Hook for code state with localStorage persistence and periodic auto-save.
 * Use with CodeEditor for candidate test page.
 */
export function usePersistedCode({
  storageKey,
  initialCode,
  onAutoSave,
  autoSaveIntervalMs = AUTO_SAVE_INTERVAL_MS,
}: UsePersistedCodeOptions): [string, (value: string) => void] {
  const [code, setCodeState] = useState<string>(() => {
    if (typeof window === 'undefined' || !storageKey) return initialCode;
    const saved = localStorage.getItem(storageKey);
    return saved !== null ? saved : initialCode;
  });

  const isInitialMount = useRef(true);
  const lastSaved = useRef<string>(code);
  const onAutoSaveRef = useRef(onAutoSave);
  onAutoSaveRef.current = onAutoSave;

  useEffect(() => {
    if (!storageKey || typeof window === 'undefined') return;
    if (isInitialMount.current) {
      isInitialMount.current = false;
      const saved = localStorage.getItem(storageKey);
      if (saved !== null) setCodeState(saved);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey) return;
    localStorage.setItem(storageKey, code);
  }, [storageKey, code]);

  useEffect(() => {
    if (!onAutoSaveRef.current) return;
    const id = setInterval(() => {
      if (lastSaved.current !== code) {
        lastSaved.current = code;
        onAutoSaveRef.current?.(code);
      }
    }, autoSaveIntervalMs);
    return () => clearInterval(id);
  }, [code, autoSaveIntervalMs]);

  const setCode = useCallback((value: string) => {
    setCodeState(value);
    lastSaved.current = value;
  }, []);

  return [code, setCode];
}
