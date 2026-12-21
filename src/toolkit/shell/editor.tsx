import { createContext, useRef, type ReactNode } from 'react';

export const Draft = createContext<{ text: string; files: File[] } | null>(null);

export function EditorSession({ children }: { children: ReactNode }) {
  const draft = useRef({ text: '', files: [] as File[] });
  return <Draft.Provider value={draft.current}>{children}</Draft.Provider>;
}
