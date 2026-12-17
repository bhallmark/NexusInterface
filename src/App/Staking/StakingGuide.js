import { accountsQuery } from 'lib/user';
import { goToSend } from 'lib/send';
import { formatNumber } from 'lib/intl';
import { stakeSizeAdvice, stakePracticalFrom } from 'lib/stakeSize';
import { openModal } from 'lib/ui';
import AdjustStakeModal from 'components/AdjustStakeModal';
import Button from 'components/Button';

__ = __context('User.Staking');

//shown until the first stake exists: what staking needs, and whether this wallet holds enough for it
export default function StakingGuide({ info }) {
  const accounts = accountsQuery.use();
  if (!accounts) return null;
  const nxsAccounts = accounts.filter((a) => String(a.token) === '0');
  const trust = nxsAccounts.find((a) => a.name === 'trust');
  const spendable = nxsAccounts.filter((a) => a !== trust).sort((a, b) => (Number(b.balance) || 0) - (Number(a.balance) || 0));
  const trustBalance = Number(info.balance ?? trust?.balance) || 0;
  //coins still on the way in count as held
  const total = nxsAccounts.reduce((sum, a) => sum + (Number(a.balance) || 0) + (Number(a.unclaimed) || 0) + (Number(a.unconfirmed) || 0), 0);
  //once trust holds coins, they are what the first stake would be
  const basis = trustBalance > 0 ? trustBalance : total;
  const advice = stakeSizeAdvice(basis);
  //the wallet holds enough, only the trust account is short
  const trustShort = advice === 'tooSmall' && trustBalance > 0 && stakeSizeAdvice(total) !== 'tooSmall';
  const practical = formatNumber(stakePracticalFrom, 0);
  const amount = formatNumber(basis, 6);
  const moveToTrust = () => {
    if (!trust || !spendable[0]) return;
    goToSend({ sendFrom: `account:${spendable[0].address}`, recipients: [{ nameOrAddress: trust.address }] });
  };
  const moveBack = () => {
    if (!trust || !spendable[0]) return;
    goToSend({ sendFrom: `account:${trust.address}`, recipients: [{ nameOrAddress: spendable[0].address, amount: String(trustBalance) }] });
  };
  const steps = [
    { title: __('1. Move NXS to your trust account'), text: trustBalance > 0 ? __('%{amount} NXS are in your trust account.', { amount: formatNumber(trustBalance, 6) }) : __('Send the amount you want to stake from your other account to your trust account.'), done: trustBalance > 0 },
    info.new
      ? { title: __('2. Start staking and wait'), text: __('The first Genesis transaction comes after about 72 hours. Keep the trust balance unchanged until then.'), done: !!info.staking }
      : { title: __('2. Set a stake amount'), text: __('This trust account has staked before: choose how much of its balance to lock as stake, then start staking.'), done: false },
    { title: __('3. Rewards start'), text: __('Each Trust transaction your stake makes adds a reward to it.'), done: false },
  ];

  if (trustShort) {
    return <section className="card guide" data-advice={advice}>
      <div className="eyebrow">{__('Staking guide')}</div>
      <h2>{__('Too few NXS in your trust account to stake')}</h2>
      <p>{__('Your trust account holds %{amount} NXS, and that whole balance would become your stake. Staking only works well from about %{practical} NXS, so move more NXS to trust before you start staking, or move these back.', { amount, practical })}</p>
      <div className="actions">
        {spendable[0] && <Button skin="primary" onClick={moveToTrust}>{__('Move more NXS to trust')}</Button>}
        {spendable[0] && <Button onClick={moveBack}>{__('Move them back')}</Button>}
      </div>
    </section>;
  }

  if (advice === 'tooSmall') {
    return <section className="card guide" data-advice={advice}>
      <div className="eyebrow">{__('Staking guide')}</div>
      <h2>{__('Your NXS balance is too small to stake')}</h2>
      <p>{__('You hold %{amount} NXS. Staking only works well from about %{practical} NXS, and that level moves with the network. A small stake may never produce a block, and staked NXS stay locked in the trust account until it does, so staking is not recommended for now.', { amount: formatNumber(total, 6), practical })}</p>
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
    <div className="actions">
      {trustBalance <= 0 && spendable[0] && <Button skin={advice === 'ok' ? 'primary' : 'default'} onClick={moveToTrust}>{__('Move NXS to trust')}</Button>}
      {trustBalance > 0 && !info.new && <Button skin={advice === 'ok' ? 'primary' : 'default'} onClick={() => openModal(AdjustStakeModal)}>{__('Set stake amount')}</Button>}
      {trustBalance > 0 && spendable[0] && <Button onClick={moveBack}>{__('Move them back')}</Button>}
    </div>
  </section>;
}
