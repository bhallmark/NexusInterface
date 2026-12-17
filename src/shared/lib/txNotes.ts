import path from 'path';
import fs from 'fs';
import { atom, useAtomValue } from 'jotai';
import { store, subscribe } from 'lib/store';
import { userGenesisAtom } from 'lib/session';
import { walletDataDir } from 'consts/paths';
import { readJson, writeJson } from 'utils/json';

//private notes on transactions, kept on this PC only, per user
const filePath = path.join(walletDataDir, 'transaction-notes.json');

type Notes = Record<string, Record<string, string>>;

function readNotes(): Notes {
  if (!fs.existsSync(filePath)) return {};
  const json = readJson(filePath);
  return json?.notes && typeof json.notes === 'object' ? json.notes : {};
}

export const txNotesAtom = atom<Notes>(readNotes());

subscribe(txNotesAtom, (notes) => {
  setTimeout(() => writeJson(filePath, { notes }), 0);
});

export const getTxNote = (txid?: string) => {
  const genesis = store.get(userGenesisAtom);
  return (genesis && txid && store.get(txNotesAtom)[genesis]?.[txid]) || '';
};

export function useTxNote(txid?: string) {
  const notes = useAtomValue(txNotesAtom);
  const genesis = useAtomValue(userGenesisAtom);
  return (genesis && txid && notes[genesis]?.[txid]) || '';
}

export function setTxNote(txid: string, text: string) {
  const genesis = store.get(userGenesisAtom);
  if (!genesis || !txid) return;
  const note = text.trim();
  store.set(txNotesAtom, (notes) => {
    const own = { ...(notes[genesis] || {}) };
    if (note) own[txid] = note;
    else delete own[txid];
    return { ...notes, [genesis]: own };
  });
}
