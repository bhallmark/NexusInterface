import { useState, CSSProperties } from 'react';
import styled from '@emotion/styled';
import { Link } from 'react-router';
import { useAtomValue } from 'jotai';

import Dropdown, { DropdownComponent } from 'components/Dropdown';
import Icon from 'components/Icon';
import userIcon from 'icons/user.svg';
import lockIcon from 'icons/padlock.svg';
import recoveryIcon from 'icons/key.svg';
import logoutIcon from 'icons/logout.svg';
import switchIcon from 'icons/swap.svg';
import loginIcon from 'icons/padlock-open.svg';
import plusIcon from 'icons/plus.svg';
import LoginModal from 'components/LoginModal';
import NewUserModal from 'components/NewUserModal';
import SetRecoveryModal from 'components/SetRecoveryModal';
import ChangePasswordPinModal from 'components/ChangePasswordPinModal';
import { multiUserAtom } from 'lib/coreInfo';
import { openModal, showNotification } from 'lib/ui';
import {
  logOut,
  loggedInAtom,
  usernameAtom,
  hasRecoveryPhraseAtom,
} from 'lib/session';

import SwitchUserModal from './SwitchUserModal';

import themeStyles from 'utils/themeStyles';
import { openErrorDialog } from 'lib/dialog';
import { settingsAtom } from 'lib/settings';

__ = __context('Header.UserDropdown');

const UserDropdownComponent = styled(DropdownComponent)({
  width: 260,
  maxWidth: 'calc(100vw - 24px)',
  boxSizing: 'border-box',
  overflowY: 'auto',
});
const MenuItem = styled(Dropdown.MenuItem.withComponent('button'))({
  width: '100%',
  boxSizing: 'border-box',
  border: 0,
  background: 'transparent',
  color: 'inherit',
  font: 'inherit',
  textAlign: 'left',
  textDecoration: 'none',
  whiteSpace: 'normal',
  gap: 12,
  '> svg': { width: 18, height: 18, flexShrink: 0, color: 'inherit', fill: 'currentColor' },
  '&:disabled': { opacity: 0.5, cursor: 'wait' },
});
const Separator = Dropdown.Separator;

const CurrentUser = styled.div(themeStyles([{
  padding: '5px 15px 10px',
  textAlign: 'center'
}], [{
  padding: '12px 12px 10px',
  textAlign: 'left'
}]));

const Username = styled.div(themeStyles([({
  theme
}) => ({
  color: theme.primary,
  fontWeight: 'bold'
})], [({
  theme
}) => ({
  color: theme.primary,
  fontSize: 15,
  fontWeight: 600,
  overflowWrap: 'anywhere'
})]));

interface LoggedInDropdownProps {
  closeDropdown: () => void;
}

function LoggedInDropdown({ closeDropdown }: LoggedInDropdownProps) {
  const username = useAtomValue(usernameAtom);
  const hasRecoveryPhrase = useAtomValue(hasRecoveryPhraseAtom);
  const multiUser = useAtomValue(multiUserAtom);
  const manualDaemon = useAtomValue(settingsAtom).manualDaemon;
  const [loggingOut, setLoggingOut] = useState(false);

  return (
    <>
      <CurrentUser>
        <Username>{username}</Username>
      </CurrentUser>
      <Separator />

      <MenuItem as={Link} to="/User" onClick={closeDropdown}>
        <Icon icon={userIcon} aria-hidden="true" />
        {__('User profile')}
      </MenuItem>
      <MenuItem onClick={() => {
        closeDropdown();
        openModal(ChangePasswordPinModal);
      }}>
        <Icon icon={lockIcon} aria-hidden="true" />
        {__('Change password & PIN')}
      </MenuItem>
      <MenuItem onClick={() => {
        closeDropdown();
        openModal(SetRecoveryModal);
      }}>
        <Icon icon={recoveryIcon} aria-hidden="true" />
        {hasRecoveryPhrase ? __('Recovery settings') : __('Set recovery phrase')}
      </MenuItem>
      <Separator />

      {multiUser && (
        <>
          <MenuItem
            onClick={() => {
              openModal(SwitchUserModal);
              closeDropdown();
            }}
          >
            <Icon icon={switchIcon} aria-hidden="true" />
            {__('Switch user')}
          </MenuItem>
          <MenuItem
            onClick={() => {
              openModal(LoginModal);
              closeDropdown();
            }}
          >
            <Icon icon={loginIcon} aria-hidden="true" />
            {__('Log in to another user')}
          </MenuItem>
          <Separator />
        </>
      )}

      <MenuItem
        disabled={loggingOut}
        onClick={async () => {
          setLoggingOut(true);
          try {
            await logOut();
          } catch (err: any) {
            closeDropdown();
            openErrorDialog({
              message: __('Error logging out'),
              note: err?.message || String(err),
            });
            return;
          } finally {
            setLoggingOut(false);
          }
          closeDropdown();
          showNotification(__('Logged out'));
        }}
      >
        <Icon icon={logoutIcon} aria-hidden="true" style={{ fill: 'none' }} />
        {multiUser && !manualDaemon ? __('Log out of all users') : __('Log out')}
      </MenuItem>
    </>
  );
}

interface NotLoggedInDropdownProps {
  closeDropdown: () => void;
}

function NotLoggedInDropdown({ closeDropdown }: NotLoggedInDropdownProps) {
  const multiUser = useAtomValue(multiUserAtom);
  return (
    <>
      <MenuItem
        onClick={() => {
          openModal(LoginModal);
          closeDropdown();
        }}
      >
        <Icon icon={loginIcon} aria-hidden="true" />
        {__('Log in')}
      </MenuItem>
      {multiUser && (
        <MenuItem
          onClick={() => {
            openModal(SwitchUserModal);
            closeDropdown();
          }}
        >
          <Icon icon={switchIcon} aria-hidden="true" />
          {__('Switch user')}
        </MenuItem>
      )}
      <MenuItem
        onClick={() => {
          openModal(NewUserModal);
          closeDropdown();
        }}
      >
        <Icon icon={plusIcon} aria-hidden="true" />
        {__('Create new user')}
      </MenuItem>
    </>
  );
}

interface UserDropdownProps {
  closeDropdown: () => void;
  style?: CSSProperties;
}

export default function UserDropdown({
  closeDropdown,
  ...rest
}: UserDropdownProps) {
  const loggedIn = useAtomValue(loggedInAtom);
  return (
    <UserDropdownComponent {...rest}>
      {loggedIn ? (
        <LoggedInDropdown closeDropdown={closeDropdown} />
      ) : (
        <NotLoggedInDropdown closeDropdown={closeDropdown} />
      )}
    </UserDropdownComponent>
  );
}
