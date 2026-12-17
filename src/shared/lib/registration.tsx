import log from 'electron-log';

import LoginModal from 'components/LoginModal';
import { store, subscribe } from 'lib/store';
import { callAPI } from 'lib/api';
import { blocksAtom, isCoreConnected, multiUserAtom } from 'lib/coreInfo';
import { settingsAtom, updateSettings } from 'lib/settings';
import { loggedInAtom, logOut, usernameAtom } from 'lib/session';
import { openErrorDialog } from 'lib/dialog';
import { showNotification, openModal, isModalOpen } from 'lib/ui';
import { navigate } from 'lib/wallet';

__ = __context('NewUser');

const checkSeconds = 15;

let checking = false;

async function check() {
  const pending = store.get(settingsAtom).pendingRegistration;
  if (!pending || pending.confirmedAt || checking || !isCoreConnected()) return;
  checking = true;
  try {
    const status = await callAPI('profiles/status/master', {
      username: pending.username,
    });
    if (!status?.confirmed) return;
    //the user may have stopped waiting meanwhile
    if (
      store.get(settingsAtom).pendingRegistration?.username !== pending.username
    ) {
      return;
    }
    //the screen stays and says it is done until the user logs in or closes it
    updateSettings({
      pendingRegistration: { ...pending, confirmedAt: Date.now() },
    });
    log.info(`Registration - ${pending.username} confirmed`);
    showNotification(
      __(
        'User <b>%{username}</b> has been successfully registered',
        { username: pending.username },
        {
          b: (text) => (
            <span>
              &nbsp;<strong>{text}</strong>&nbsp;
            </span>
          ),
        }
      ),
      'success'
    );
    openRegistrationLogin();
  } catch (err) {
    //not in a block yet: the core does not know the name
  } finally {
    checking = false;
  }
}

/** Login for the new user, its name already filled in */
//asked = the user clicked Log in, then another user logged in now is logged out first (one user per core)
export async function openRegistrationLogin(asked = false) {
  const pending = store.get(settingsAtom).pendingRegistration;
  if (isModalOpen(LoginModal)) return;
  if (store.get(loggedInAtom) && !store.get(multiUserAtom)) {
    if (!asked) return;
    try {
      await logOut();
    } catch (err: any) {
      openErrorDialog({ message: __('Error logging out'), note: err?.message });
      return;
    }
  }
  openModal(LoginModal, { username: pending?.username });
}

export function startRegistration(username: string) {
  updateSettings({
    pendingRegistration: { username, startedAt: Date.now() },
  });
  navigate('/');
}

export function stopWaitingForRegistration() {
  updateSettings({ pendingRegistration: null });
}

export function prepareRegistration() {
  //once the new user is logged in the screen has done its job, another user logging in keeps it
  subscribe(usernameAtom, (username) => {
    const pending = store.get(settingsAtom).pendingRegistration;
    if (username && pending && username === pending.username) {
      updateSettings({ pendingRegistration: null });
    }
  });
  subscribe(blocksAtom, () => {
    check();
  });
  setInterval(check, checkSeconds * 1000);
  check();
}
