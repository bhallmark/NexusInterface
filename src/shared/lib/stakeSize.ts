import { confirm } from 'lib/dialog';
import { formatNumber } from 'lib/intl';

__ = __context('AdjustStake');

//Staked NXS stay locked in the trust account until the stake makes a block, and a small stake may never make one.
//There is no protocol minimum, but in practice continuous staking needs about 17,000 to 30,000 NXS (it moves with
//the stake difficulty). Nexus pooled staking for small holders was announced but never shipped.
export const stakeTooSmallBelow = 1000;
export const stakePracticalFrom = 20000;

export type StakeSizeAdvice = 'tooSmall' | 'slow' | 'ok';

export function stakeSizeAdvice(amount: number): StakeSizeAdvice {
  if (!(amount >= stakeTooSmallBelow)) return 'tooSmall';
  if (amount < stakePracticalFrom) return 'slow';
  return 'ok';
}

//asks before an amount below the practical level is locked for staking, true = go on
export async function confirmSmallStake(amount: number) {
  const advice = stakeSizeAdvice(amount);
  if (advice === 'ok') return true;
  return await confirm({
    question:
      advice === 'tooSmall'
        ? __('Stake this small amount?')
        : __('Staking %{amount} NXS can be very slow', {
            amount: formatNumber(amount, 0),
          }),
    note:
      advice === 'tooSmall'
        ? __(
            'Staked NXS are locked in your trust account and only come back when your stake produces a block. A small stake can take a very long time, or never, to produce one, so the coins may stay locked with no reward. Nexus pooled staking for small holders is not available.'
          )
        : __(
            'Staked NXS are locked in your trust account until your stake produces a block. Below about %{practical} NXS that can take weeks or longer, and the coins earn nothing until then.',
            { practical: formatNumber(stakePracticalFrom, 0) }
          ),
    labelYes: __('Stake anyway'),
    labelNo: __('Cancel'),
    skinYes: 'danger',
  });
}
