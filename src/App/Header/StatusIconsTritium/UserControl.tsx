// External
import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import styled from '@emotion/styled';
import { useAtomValue } from 'jotai';

// Internal
import Icon from 'components/Icon';
import Arrow from 'components/Arrow';
import Overlay from 'components/Overlay';
import { loggedInAtom } from 'lib/session';
import userIcon from 'icons/user.svg';
import { timing } from 'styles';
import * as color from 'utils/color';

import StatusIcon from './StatusIcon';
import UserDropdown from './UserDropdown';

import themeStyles from 'utils/themeStyles';
import { useTheme } from '@emotion/react';

__ = __context('Header');

const UserControlComponent = styled(StatusIcon)(themeStyles([({
  theme
}) => ({
  display: 'flex',
  alignItems: 'center',
  appearance: 'none',
  background: 'transparent',
  border: 0,
  padding: 0,
  font: 'inherit',
  cursor: 'pointer',
  color: theme.primary,
  transitionProperty: 'color, filter',
  transitionDuration: timing.normal,
  '&:hover': {
    color: color.lighten(theme.primary, 0.2),
    filter: `drop-shadow(0 0 3px ${color.fade(theme.primary, 0.5)})`
  }
})], [({
  theme
}) => ({
  display: 'flex',
  alignItems: 'center',
  cursor: 'pointer',
  color: theme.primary,
  marginLeft: 0,
  padding: '0 10px',
  '&[aria-expanded="true"]': {
    background: color.fade(theme.primary, 0.85),
    borderColor: color.fade(theme.primary, 0.5)
  },
  transitionProperty: 'color, filter',
  transitionDuration: timing.normal,
  '&:hover': {
    color: color.lighten(theme.primary, 0.2),
    filter: `drop-shadow(0 0 3px ${color.fade(theme.primary, 0.5)})`
  }
})]), ({
  loggedIn
}) => ({
  opacity: loggedIn ? 1 : 0.7
}));

export default function UserControl() {
  const { modern } = useTheme();
  const [open, setOpen] = useState(false);
  const [headerBottom, setHeaderBottom] = useState(0);
  const controlRef = useRef<HTMLButtonElement>(null);
  const loggedIn = useAtomValue(loggedInAtom);

  useLayoutEffect(() => {
    if (!open) return;
    const header = controlRef.current?.closest('header');
    if (!header) return;
    const updatePosition = () => setHeaderBottom(header.getBoundingClientRect().bottom);
    updatePosition();
    const observer = new ResizeObserver(updatePosition);
    observer.observe(header);
    window.addEventListener('resize', updatePosition);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updatePosition);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        controlRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const openDropdown = () => {
    setOpen((value) => !value);
  };

  const closeDropdown = () => {
    setOpen(false);
  };

  const getDropdownStyle = () => {
    const el = controlRef.current;
    if (!el) return {};

    const rect = el.getBoundingClientRect();
    return {
      minWidth: 120,
      top: rect.bottom + 18,
      right: Math.max(12, window.innerWidth - rect.right),
      maxHeight: Math.max(120, window.innerHeight - rect.bottom - 30),
    };
  };

  return (
    modern ? (<>
      <UserControlComponent
        as="button"
        type="button"
        aria-label={__('Account menu')}
        aria-expanded={open}
        ref={controlRef}
        onClick={openDropdown}
        loggedIn={loggedIn}
      >
        <Icon icon={userIcon} />
        <Arrow
          direction={open ? 'up' : 'down'}
          width={7}
          height={4}
          style={{ marginLeft: 8, opacity: 0.7 }}
        />
      </UserControlComponent>
      {open && (
        <Overlay data-user-menu-lightbox dimBackground style={{ top: headerBottom }} backgroundStyle={{ top: headerBottom }} onBackgroundClick={closeDropdown}>
          <UserDropdown
            closeDropdown={closeDropdown}
            style={getDropdownStyle()}
          />
        </Overlay>
      )}
    </>) : (<>
      <UserControlComponent
        as="button"
        type="button"
        aria-label={__('Account menu')}
        aria-expanded={open}
        ref={controlRef}
        onClick={openDropdown}
        loggedIn={loggedIn}
      >
        <Icon icon={userIcon} />
        <Arrow
          direction={open ? 'up' : 'down'}
          width={10}
          height={6}
          style={{ marginLeft: 5 }}
        />
      </UserControlComponent>
      {open && (
        <Overlay data-user-menu-lightbox dimBackground style={{ top: headerBottom }} backgroundStyle={{ top: headerBottom }} onBackgroundClick={closeDropdown}>
          <UserDropdown
            closeDropdown={closeDropdown}
            style={getDropdownStyle()}
          />
        </Overlay>
      )}
    </>)
  );
}

interface UserControlComponentProps {
  loggedIn: boolean;
}
