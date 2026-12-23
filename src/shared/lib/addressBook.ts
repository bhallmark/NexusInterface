import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { atom } from 'jotai';
import { store, subscribe } from 'lib/store';
import { walletDataDir } from 'consts/paths';
import { emailRegex } from 'consts/misc';
import { readJson, writeJson } from 'utils/json';

const fileName = 'addressbook.json';
const filePath = path.join(walletDataDir, fileName);
export const addressBookBackupDir = path.join(walletDataDir, 'addressbook-backups');
const keptBackups = 30;

//one copy a day of the book as it was before the first change that day
function dailyBackup() {
  try {
    if (!fs.existsSync(filePath)) return;
    const json = readJson(filePath);
    if (!json?.addressBook || !Object.keys(json.addressBook).length) return;
    const day = new Date().toISOString().slice(0, 10);
    const target = path.join(addressBookBackupDir, `addressbook-${day}.json`);
    if (fs.existsSync(target)) return;
    fs.mkdirSync(addressBookBackupDir, { recursive: true });
    fs.copyFileSync(filePath, target);
    const old = fs
      .readdirSync(addressBookBackupDir)
      .filter((f) => /^addressbook-\d{4}-\d{2}-\d{2}\.json$/.test(f))
      .sort()
      .reverse()
      .slice(keptBackups);
    old.forEach((f) => fs.rmSync(path.join(addressBookBackupDir, f), { force: true }));
  } catch (err) {
    console.error('Address Book backup error: ', err);
  }
}

const contactSchema = z.object({
  name: z.string(),
  addresses: z.array(
    z.object({
      address: z.string(),
      isMine: z.boolean(),
      label: z.string().optional(),
    })
  ),
  genesis: z.string().optional(),
  email: z.string().regex(emailRegex).optional(),
  phoneNumber: z.string().optional(),
  timeZone: z.number().int().min(-720).max(840).optional(),
  notes: z.string().optional(),
});

const addressBookSchema = z.record(z.string(), contactSchema);

export type Contact = z.infer<typeof contactSchema>;
export type AddressBook = z.infer<typeof addressBookSchema>;

//empty optional fields (older saves wrote email: '' and timeZone: null) count as not set
const dropEmptyFields = (contact: any) =>
  contact && typeof contact === 'object'
    ? Object.fromEntries(
        Object.entries(contact).filter(
          ([key, value]) => key === 'name' || (value !== '' && value !== null)
        )
      )
    : contact;

function loadAddressBookFromFile() {
  // TODO: deprecate genesis usage in address fields
  if (!fs.existsSync(filePath)) {
    writeJson(filePath, { addressBook: {} });
    return {} as AddressBook;
  }
  const json = readJson(filePath);
  const stored = json?.addressBook;
  if (!stored || typeof stored !== 'object') {
    if (json) backUpAddressBookFile();
    writeJson(filePath, { addressBook: {} });
    return {} as AddressBook;
  }
  const addressBook: AddressBook = {};
  let skipped = false;
  for (const [key, value] of Object.entries(stored)) {
    const parsed = contactSchema.safeParse(dropEmptyFields(value));
    if (parsed.success) {
      addressBook[key] = parsed.data;
    } else {
      skipped = true;
      console.error('Address Book validation error: ', key, parsed.error);
    }
  }
  //never drop a contact silently, keep the file as it was
  if (skipped) backUpAddressBookFile();
  return addressBook;
}

function backUpAddressBookFile() {
  try {
    fs.copyFileSync(
      filePath,
      path.join(walletDataDir, `addressbook-backup-${Date.now()}.json`)
    );
  } catch (err) {
    console.error('Address Book backup error: ', err);
  }
}

function saveAddressBookToFile(addressBook: AddressBook) {
  dailyBackup();
  return writeJson(filePath, { addressBook });
}

const compareNames = (a: Contact, b: Contact) => {
  let nameA = a.name.toUpperCase();
  let nameB = b.name.toUpperCase();
  if (nameA < nameB) {
    return -1;
  }
  if (nameA > nameB) {
    return 1;
  }
  return 0;
};

const initialAddressBook = loadAddressBookFromFile();
export const addressBookAtom = atom<AddressBook>(initialAddressBook);
export const contactsAtom = atom((get) => {
  const addressBook = get(addressBookAtom);
  return addressBook && Object.values(get(addressBookAtom)).sort(compareNames);
});
export const searchQueryAtom = atom('');
export const selectedContactNameAtom = atom<string | null>(null);

const timerId: NodeJS.Timeout | undefined = undefined;
subscribe(addressBookAtom, (addressBook) => {
  clearTimeout(timerId);
  setTimeout(() => {
    saveAddressBookToFile(addressBook);
  }, 0);
});

export const lookupAddress = (address?: string) => {
  const addressBook = store.get(addressBookAtom);
  for (const contact of Object.values(addressBook)) {
    const match =
      contact.addresses && contact.addresses.find((a) => a.address === address);
    if (match) {
      return {
        name: contact.name,
        label: match.label,
      };
    }
  }
  return undefined;
};

export const addNewContact = (contact: Contact) => {
  const addressBook = store.get(addressBookAtom);
  const updatedAddressBook = { ...addressBook, [contact?.name]: contact };
  store.set(addressBookAtom, updatedAddressBook);
};

export const updateContact = (oldName: string, contact: Contact) => {
  const addressBook = store.get(addressBookAtom);
  const updatedAddressBook = { ...addressBook, [contact.name]: contact };
  if (oldName !== contact.name) {
    delete updatedAddressBook[oldName];
    if (store.get(selectedContactNameAtom) === oldName) {
      store.set(selectedContactNameAtom, contact.name);
    }
  }
  store.set(addressBookAtom, updatedAddressBook);
};

export const deleteContact = (name: string) => {
  const updatedAddressBook = { ...store.get(addressBookAtom) };
  delete updatedAddressBook[name];
  store.set(addressBookAtom, updatedAddressBook);
};

export const selectContact = (name: string) => store.set(selectedContactNameAtom, name);
export const searchContact = (query: string) => store.set(searchQueryAtom, query);
