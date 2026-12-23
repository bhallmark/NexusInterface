import { useEffect, useState } from 'react';
import { MultilineTextField } from 'components/TextField';
import Button from 'components/Button';
import { setTxNote, useTxNote } from 'lib/txNotes';

__ = __context('TransactionNote');

export default function TxNoteField({ txid }: { txid: string }) {
  const saved = useTxNote(txid);
  const [text, setText] = useState(saved);
  useEffect(() => setText(saved), [saved]);
  const changed = text.trim() !== saved;
  return (
    <div style={{ marginTop: 16 }}>
      <label htmlFor={`tx-note-${txid}`} style={{ display: 'block', fontSize: 12, marginBottom: 6, opacity: 0.75 }}>
        {__('Private note (only on this computer)')}
      </label>
      <MultilineTextField
        id={`tx-note-${txid}`}
        rows={2}
        maxLength={500}
        value={text}
        placeholder={__('What was this payment for?')}
        onChange={(e) => setText(e.target.value)}
      />
      {changed && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
          <Button skin="plain" onClick={() => setText(saved)}>
            {__('Cancel')}
          </Button>
          <Button skin="primary" onClick={() => setTxNote(txid, text)}>
            {__('Save note')}
          </Button>
        </div>
      )}
    </div>
  );
}
