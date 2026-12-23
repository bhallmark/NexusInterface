import { atom } from 'jotai';

import AdjustStakeModal from 'components/AdjustStakeModal';
import { confirmSmallStake } from 'lib/stakeSize';
import { StakeInfo, Transaction, callAPI } from 'lib/api';
import { restartCore } from 'lib/core';
import { isSynchronized } from 'lib/coreInfo';
import {
  confirm,
  confirmPin,
  openErrorDialog,
  openInfoDialog,
} from 'lib/dialog';
import {
  stakeInfoQuery,
  userStatusQuery,
  loggedInAtom,
  userGenesisAtom,
  txCountAtom,
  requestStakingOnNextLogin,
} from 'lib/session';
import jotaiQuery from 'utils/jotaiQuery';
import { settingsAtom, updateSettings } from 'lib/settings';
import { store, subscribe } from 'lib/store';
import { openModal, showNotification } from 'lib/ui';
import UT from 'lib/usageTracking';
import { formatNumber } from 'lib/intl';
import StopStakingModal, {
  StopStakingChoice,
} from 'components/StopStakingModal';

__ = __context('User.Staking');

/** Latest staking rewards (Trust and Genesis transactions) */
export const stakeRewardsQuery = jotaiQuery<Transaction[]>({
  condition: (get) => get(loggedInAtom),
  getQueryConfig: (get) => ({
    queryKey: ['stakeRewards', get(userGenesisAtom)],
    queryFn: () =>
      callAPI('profiles/transactions/master', {
        verbose: 'summary',
        limit: 5,
        where: '(results.contracts.OP=TRUST OR results.contracts.OP=GENESIS)',
      }),
    staleTime: 300000,
    refetchOnMount: 'always',
  }),
  refetchTriggers: [txCountAtom],
});

export type StakingAction = 'starting' | 'stopping' | 'unstaking';

/** Staking action in progress, the staking buttons are disabled meanwhile */
export const stakingActionAtom = atom<StakingAction | null>(null);

async function runAction(action: StakingAction, fn: () => Promise<void>) {
  if (store.get(stakingActionAtom)) return;
  store.set(stakingActionAtom, action);
  try {
    await fn();
  } catch (err: any) {
    console.error(err);
    openErrorDialog({
      message: __('Error'),
      note: err?.message || String(err),
    });
  } finally {
    store.set(stakingActionAtom, null);
  }
}

//a pending "unstake, then stop" belongs to the user who asked for it, not to whoever is logged in now
export function unstakePendingFor(
  setting: string | boolean | undefined,
  genesis: string | undefined
) {
  return !!genesis && setting === genesis;
}

function promptForStakeAmount() {
  let completed = false;
  return new Promise<boolean>((resolve) => {
    openModal(AdjustStakeModal, {
      onComplete: () => {
        completed = true;
        resolve(false);
      },
      onClose: () => {
        if (!completed) {
          resolve(true);
        }
      },
    });
  });
}

function chooseStopMode(stakeInfo: StakeInfo) {
  return new Promise<StopStakingChoice>((resolve) => {
    openModal(StopStakingModal, { stakeInfo, onChoose: resolve });
  });
}

async function unlockForStaking() {
  await userStatusQuery.refetch();
  if (!store.get(loggedInAtom)) {
    openInfoDialog({
      message: __('Staking will start after you log in'),
    });
    return;
  }
  const userStatus = store.get(userStatusQuery.valueAtom);
  if (userStatus?.unlocked.staking === false) {
    const pin = await confirmPin({
      note: __('Enter your PIN to start staking'),
    });
    if (!pin) return;
    await callAPI('sessions/unlock/local', { pin, staking: true });
  }
  if (!isSynchronized()) {
    openInfoDialog({
      message: __(
        'Staking will automatically start when your wallet is synchronized'
      ),
    });
  }
}

/**
 * Stop the minter by restarting the core without staking.
 * Locking the session for staking does not stop a running minter in core 5.1
 */
async function stopStakingNow() {
  //a remote core is not ours to restart, its own -stake flag decides
  if (store.get(settingsAtom).manualDaemon) {
    updateSettings({ stopStakingAfterUnstake: false });
    openInfoDialog({
      message: __('Staking runs on the remote core'),
      note: __(
        'The wallet cannot stop staking on a remote core. Restart that core without staking (-stake=0 or no -stake in its nexus.conf).'
      ),
    });
    return;
  }
  updateSettings({ enableStaking: false, stopStakingAfterUnstake: false });
  UT.StopStake();
  showNotification(__('Restarting Core'));
  await restartCore();
  stakeInfoQuery.refetch();
}

export function startStaking(stakeInfo: StakeInfo | null | undefined) {
  return runAction('starting', async () => {
    if (!stakeInfo) return;
    const { liteMode, multiUser, enableStaking, manualDaemon } =
      store.get(settingsAtom);

    if (!stakeInfo.stake && !stakeInfo.balance) {
      openErrorDialog({
        message: __('Trust balance empty!'),
        note: __(
          'You must send some NXS to your <b>trust</b> account first',
          undefined,
          { b: (text) => <strong>{text}</strong> }
        ),
      });
      return;
    }

    //the first Genesis locks the whole trust balance as stake
    if (
      stakeInfo.new &&
      !(await confirmSmallStake((stakeInfo.balance || 0) + (stakeInfo.stake || 0)))
    ) {
      return;
    }

    //an established trust account stakes nothing until a stake amount is set
    if (!stakeInfo.new && !stakeInfo.stake && !stakeInfo.change) {
      const cancelled = await promptForStakeAmount();
      if (cancelled) return;
    }

    if (!manualDaemon && (liteMode || !enableStaking || multiUser)) {
      const confirmed = await confirm({
        question: __('Start staking'),
        note: (
          <div style={{ textAlign: 'left' }}>
            <p>
              {__(
                'In order to start staking, the following settings need to be changed:'
              )}
            </p>
            <ul>
              {!!liteMode && (
                <li style={{ listStyle: 'initial' }}>
                  {__('Lite mode needs to be turned OFF')}
                </li>
              )}
              {!!multiUser && (
                <li style={{ listStyle: 'initial' }}>
                  {__('Multi-user needs to be turned OFF')}
                </li>
              )}
              {!enableStaking && (
                <li style={{ listStyle: 'initial' }}>
                  {__('Enable staking needs to be turned ON')}
                </li>
              )}
            </ul>
          </div>
        ),
        labelYes: __('Apply changes'),
        labelNo: __('Cancel'),
      });
      if (!confirmed) return;

      updateSettings({
        enableStaking: true,
        liteMode: false,
        multiUser: false,
      });
      UT.StartStake();
      requestStakingOnNextLogin(store.get(userGenesisAtom));
      showNotification(__('Restarting Core'));
      await restartCore();
    }

    await unlockForStaking();
    stakeInfoQuery.refetch();
  });
}

//set when an unstake request was just sent, until the core lists it as pending
let unstakeRequestPending = false;

async function requestUnstake(stakeInfo: StakeInfo) {
  const pin = await confirmPin({
    note: __('Enter your PIN to unlock your stake'),
  });
  if (!pin) return false;
  //expires 0 = the request stays until the next Trust transaction applies it
  await callAPI('finance/set/stake', { pin, amount: 0, expires: 0 });
  unstakeRequestPending = true;
  updateSettings({ stopStakingAfterUnstake: store.get(userGenesisAtom) || false });
  UT.AdjustStake('reduce');
  stakeInfoQuery.refetch();
  openInfoDialog({
    message: __('Unstake requested'),
    note: store.get(settingsAtom).manualDaemon
      ? __(
          'Staking continues until your next Trust transaction moves %{amount} NXS back to your available balance. Then restart the remote core without staking.',
          { amount: formatNumber(stakeInfo.stake, 6) }
        )
      : __(
          'Staking continues until your next Trust transaction moves %{amount} NXS back to your available balance. Staking then stops by itself.',
          { amount: formatNumber(stakeInfo.stake, 6) }
        ),
  });
  return true;
}

export function stopStaking(stakeInfo: StakeInfo | null | undefined) {
  return runAction('stopping', async () => {
    if (!stakeInfo) return;

    if (!stakeInfo.stake) {
      const confirmed = await confirm({ question: __('Stop staking?') });
      if (confirmed) await stopStakingNow();
      return;
    }

    //unstake already asked: only stopping right away is left
    if (
      unstakePendingFor(
        store.get(settingsAtom).stopStakingAfterUnstake,
        store.get(userGenesisAtom)
      )
    ) {
      //a remote core is not ours to stop, and the request stays pending there
      if (store.get(settingsAtom).manualDaemon) {
        openInfoDialog({
          message: __('Staking runs on the remote core'),
          note: __(
            'Your unstake request is still pending. Once the next Trust transaction returns your stake, restart that core without staking (-stake=0 or no -stake in its nexus.conf).'
          ),
        });
        return;
      }
      const confirmed = await confirm({
        question: __('Stop staking now?'),
        note: __(
          'Your unstake request is not applied yet, so your stake stays locked in the trust account until you stake again.'
        ),
        skinYes: 'danger',
      });
      if (confirmed) await stopStakingNow();
      return;
    }

    const choice = await chooseStopMode(stakeInfo);
    if (choice === 'unstake') {
      store.set(stakingActionAtom, 'unstaking');
      await requestUnstake(stakeInfo);
    } else if (choice === 'now') {
      await stopStakingNow();
    }
  });
}

/**
 * Cancel a pending "unstake, then stop": the stake stays and staking goes on
 */
export function keepStaking(stakeInfo: StakeInfo | null | undefined) {
  return runAction('starting', async () => {
    if (!stakeInfo) return;
    const pin = await confirmPin({
      note: __('Enter your PIN to keep your stake'),
    });
    if (!pin) return;
    try {
      //setting the current stake again erases the pending request
      await callAPI('finance/set/stake', { pin, amount: stakeInfo.stake });
    } catch (err: any) {
      if (err?.code !== -78) throw err;
    }
    unstakeRequestPending = false;
    updateSettings({ stopStakingAfterUnstake: false });
    stakeInfoQuery.refetch();
    showNotification(__('Your stake stays and staking continues'), 'success');
  });
}

/**
 * Finish "unstake, then stop" once the Trust transaction applied the change
 */
export function prepareStaking() {
  subscribe(stakeInfoQuery.valueAtom, (stakeInfo) => {
    //older versions saved true without the user, give it to the user logged in now
    if (
      store.get(settingsAtom).stopStakingAfterUnstake === true &&
      store.get(userGenesisAtom)
    ) {
      updateSettings({ stopStakingAfterUnstake: store.get(userGenesisAtom) });
    }
    const { stopStakingAfterUnstake } = store.get(settingsAtom);
    if (
      !stakeInfo ||
      !unstakePendingFor(stopStakingAfterUnstake, store.get(userGenesisAtom))
    )
      return;

    if (stakeInfo.change) {
      unstakeRequestPending = false;
      return;
    }
    if (unstakeRequestPending) return;

    if (!stakeInfo.stake) {
      runAction('stopping', async () => {
        showNotification(
          __('Your stake is unlocked, stopping staking'),
          'success'
        );
        await stopStakingNow();
      });
      return;
    }

    //no pending change but the stake is still there: the core dropped the request
    updateSettings({ stopStakingAfterUnstake: false });
    openErrorDialog({
      message: __('Unstake request is gone'),
      note: __(
        'The core no longer has the request to unlock your stake, so it was not applied. Staking continues. Use Stop staking to request it again.'
      ),
    });
  });
}
