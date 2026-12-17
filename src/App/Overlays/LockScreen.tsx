import styled from '@emotion/styled';
import Button from 'components/Button';
import { confirmPin, openErrorDialog } from 'lib/dialog';
import { walletLockedAtom } from 'lib/wallet';
import { store } from 'lib/store';
import { callAPI } from 'lib/api';

import { logOut } from 'lib/session';
import FullScreen from './FullScreen';

__ = __context('LockScreen');

const Wrapper = styled.div({
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
});

const BannerMessage = styled.div(({ theme }) => ({
  color: theme.primary,
  fontSize: 24,
  paddingBottom: '2em',
}));

const UnlockButton = styled(Button)({
  maxWidth: 300,
});

export default function LockedScreen() {
  return (
    <FullScreen>
      <Wrapper>
        <BannerMessage>{__('Wallet is locked')}</BannerMessage>
        <UnlockButton
          skin="primary"
          wide
          onClick={async () => {
            const pin = await confirmPin({
              confirmLabel: __('Unlock'),
            });
            if (pin) {
              try {
                const valid = await callAPI('sessions/validate/pin', {
                  pin,
                });
                if (valid) {
                  store.set(walletLockedAtom, false);
                } else {
                  openErrorDialog({
                    message: __('Invalid Pin'),
                  });
                }
              } catch (error: any) {
                openErrorDialog({
                  message: __('Error unlocking wallet'),
                  note: error?.message || __('Unknown error'),
                });
              }
            }
          }}
        >
          {__('Unlock')}
        </UnlockButton>
        <Button
          skin="plain"
          className="mt1"
          onClick={async () => {
            try {
              //logging out ends the lock too
              await logOut();
            } catch (error: any) {
              openErrorDialog({
                message: __('Error logging out'),
                note: error?.message || __('Unknown error'),
              });
            }
          }}
        >
          {__('Log out')}
        </Button>
      </Wrapper>
    </FullScreen>
  );
}
