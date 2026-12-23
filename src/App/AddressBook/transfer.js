import Ajv from 'ajv';
import fs from 'fs';
import { ipcRenderer } from 'electron';
import { emailRegex } from 'consts/misc';
import { store } from 'lib/store';
import { addressBookAtom, addNewContact, addressBookBackupDir } from 'lib/addressBook';
import { showNotification } from 'lib/ui';
import { openErrorDialog } from 'lib/dialog';

__ = __context('AddressBook');

const validate = new Ajv().compile({
  type: 'object', required: ['addressBook'], additionalProperties: false,
  properties: { addressBook: { type: 'object', additionalProperties: {
    type: 'object', required: ['name', 'addresses'], additionalProperties: false,
    properties: {
      name: { type: 'string', minLength: 1 },
      addresses: { type: 'array', items: {
        type: 'object', required: ['address', 'isMine'], additionalProperties: false,
        properties: { address: { type: 'string', pattern: '^[a-zA-Z0-9]{51,64}$' }, isMine: { type: 'boolean' }, label: { type: 'string' } },
      } },
      genesis: { type: 'string' }, email: { type: 'string', pattern: `${emailRegex.source}|^$` }, phoneNumber: { type: 'string' },
      timeZone: { type: ['integer', 'null'], minimum: -720, maximum: 840 }, notes: { type: 'string' },
    },
  } } },
});

export function parseContactImport(text, existing) {
  const data = JSON.parse(text);
  if (!validate(data)) throw new Error(__('Choose a valid Nexus address book JSON export.'));
  const names = new Set(Object.keys(existing));
  const contacts = [];
  let skipped = 0;
  for (const contact of Object.values(data.addressBook)) {
    if (!contact.name.trim() || ['__proto__', 'constructor', 'prototype'].includes(contact.name)) {
      throw new Error(__('The file contains an invalid contact name.'));
    }
    if (names.has(contact.name)) { skipped += 1; continue; }
    names.add(contact.name);
    contacts.push(contact);
  }
  return { contacts, skipped };
}

export function exportContacts(addressBook) {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ addressBook }, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'nexus-addressbook.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

//adds the contacts of an export or a backup, names already in the book are kept as they are
export function importContactsText(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new Error(__('Choose a valid Nexus address book JSON export.'));
  }
  const { contacts, skipped } = parseContactImport(JSON.stringify(data), store.get(addressBookAtom));
  contacts.forEach(addNewContact);
  showNotification(__('Imported %{count} contacts; skipped %{skipped} existing names.', { count: contacts.length, skipped }), 'success');
}

export async function pickAndImportContacts({ restore = false } = {}) {
  if (restore && !fs.existsSync(addressBookBackupDir)) {
    openErrorDialog({ message: __('No address book backup yet'), note: __('The wallet keeps a copy of your contacts each day it changes them.') });
    return;
  }
  const files = await ipcRenderer.invoke('show-open-dialog', {
    title: restore ? __('Restore contacts from a backup') : __('Import address book JSON'),
    defaultPath: restore ? addressBookBackupDir : undefined,
    properties: ['openFile'],
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (!files?.[0]) return;
  try {
    importContactsText(fs.readFileSync(files[0], 'utf8'));
  } catch (error) {
    openErrorDialog({ message: __('Unable to import contacts'), note: error.message });
  }
}
