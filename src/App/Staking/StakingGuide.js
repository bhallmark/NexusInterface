import { accountsQuery } from 'lib/user';
import { goToSend } from 'lib/send';
import { formatNumber } from 'lib/intl';
import { stakeSizeAdvice, stakePracticalFrom, confirmSmallStake } from 'lib/stakeSize';
import Button from 'components/Button';

__ = __context('User.Staking');

//shown until the first stake exists: what staking needs, and whether this wallet holds enough for it
export default function StakingGuide({ info }) {
  const accounts = accountsQuery.use();
  if (!accounts) return null;
  const nxsAccounts = accounts.filter((a) => String(a.token) === '0');
  const trust = nxsAccounts.find((a) => a.name === 'trust');
  const spendable = nxsAccounts.filter((a) => a !== trust).sort((a, b) => (Number(b.balance) || 0) - (Number(a.balance) || 0));
  const trustBalance = Number(trust?.balance) || 0;
  const total = nxsAccounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0);
  const advice = stakeSizeAdvice(total);
  const practical = formatNumber(stakePracticalFrom, 0);
  const amount = formatNumber(total, 6);
  const moveToTrust = async () => {
    if (!trust || !spendable[0]) return;
    if (!(await confirmSmallStake(total))) return;
    goToSend({ sendFrom: `account:${spendable[0].address}`, recipients: [{ nameOrAddress: trust.address }] });
  };
  const moveBack = () => {
    if (!trust || !spendable[0]) return;
    goToSend({ sendFrom: `account:${trust.address}`, recipients: [{ nameOrAddress: spendable[0].address, amount: String(trustBalance) }] });
  };
  const steps = [
    { title: __('1. Move NXS to your trust account'), text: trustBalance > 0 ? __('%{amount} NXS are in your trust account.', { amount: formatNumber(trustBalance, 6) }) : __('Send the amount you want to stake from your other account to your trust account.'), done: trustBalance > 0 },
    { title: __('2. Start staking and wait'), text: __('The first Genesis transaction comes after about 72 hours. Keep the trust balance unchanged until then.'), done: !!info.staking },
    { title: __('3. Rewards start'), text: __('Each Trust transaction your stake makes adds a reward to it.'), done: false },
  ];

  if (advice === 'tooSmall') {
    return <section className="card guide" data-advice={advice}>
      <div className="eyebrow">{__('Staking guide')}</div>
      <h2>{__('Your NXS balance is too small to stake')}</h2>
      <p>{__('You hold %{amount} NXS. Staking only works well from about %{practical} NXS, and that level moves with the network. A small stake may never produce a block, and staked NXS stay locked in the trust account until it does, so staking is not recommended for now.', { amount, practical })}</p>
      {trustBalance > 0 && spendable[0] && <>
        <p>{__('Your trust account already holds %{amount} NXS. They are not staked yet, so you can still move them back.', { amount: formatNumber(trustBalance, 6) })}</p>
        <div className="actions"><Button onClick={moveBack}>{__('Move them back')}</Button></div>
      </>}
    </section>;
  }

  return <section className="card guide" data-advice={advice}>
    <div className="eyebrow">{__('Staking guide')}</div>
    <h2>{advice === 'slow' ? __('Staking is possible, but slow with %{amount} NXS', { amount }) : __('Get started with staking')}</h2>
    <p>{advice === 'slow'
      ? __('Below about %{practical} NXS a stake can take weeks or longer to produce a block. Staked NXS stay locked in the trust account until then and earn nothing, so only stake NXS you will not need soon.', { practical })
      : __('Staked NXS are locked in your trust account and earn rewards each time your stake produces a block.')}</p>
    <ol className="steps">{steps.map((step) => <li key={step.title} data-done={step.done}><strong>{step.title}</strong><span>{step.text}</span></li>)}</ol>
    {trustBalance <= 0 && spendable[0] && <div className="actions"><Button skin={advice === 'ok' ? 'primary' : 'default'} onClick={moveToTrust}>{__('Move NXS to trust')}</Button></div>}
  </section>;
}
