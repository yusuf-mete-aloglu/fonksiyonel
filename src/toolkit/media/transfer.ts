import { createContext } from 'react';

export type Transfer = { target: string; file: File };
export const FileTransfer = createContext<{
  pending?: Transfer;
  send: (transfer?: Transfer) => void;
}>({ send: () => {} });
