import Icon from 'components/Icon';
import TransactionDetailsModal from 'components/TransactionDetailsModal';
import { stakeRewardsQuery } from 'lib/staking';
import { getBalanceChanges } from 'lib/transactions';
import { openModal } from 'lib/ui';
import { formatNumber, formatDateTime } from 'lib/intl';
import chartIcon from 'icons/bar-chart.svg';

__ = __context('User.Staking');

const rewardTimeFormat = {
  year: 'numeric',
  month: 'short',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
};

function timeSince(seconds) {
  const minutes = Math.floor((Date.now() / 1000 - seconds) / 60);
  if (minutes < 60) return __('%{smart_count} minute ago |||| %{smart_count} minutes ago', minutes);
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return __('%{smart_count} hour ago |||| %{smart_count} hours ago', hours);
  return __('%{smart_count} day ago |||| %{smart_count} days ago', Math.floor(hours / 24));
}

export default function StakeRewards() {
  const rewards = stakeRewardsQuery.use();
  return (
    <section className="card stake-rewards">
      <h2><Icon icon={chartIcon} aria-hidden="true" />{__('Recent rewards')}</h2>
      {!rewards ? (
        <p>{__('Loading...')}</p>
      ) : rewards.length === 0 ? (
        <p>{__('No staking rewards yet')}</p>
      ) : (
        <>
          <p>{__('last one %{time}', { time: timeSince(rewards[0].timestamp) })}</p>
          {rewards.map((tx) => {
            const reward = getBalanceChanges(tx).reduce((sum, c) => sum + (c.amount || 0), 0);
            return (
              <button type="button" className="balance-row reward-row" key={tx.txid} onClick={() => openModal(TransactionDetailsModal, { txid: tx.txid })}>
                <span>{formatDateTime(tx.timestamp * 1000, rewardTimeFormat)}</span>
                <strong>+{formatNumber(reward, 6)} NXS</strong>
              </button>
            );
          })}
        </>
      )}
    </section>
  );
}
