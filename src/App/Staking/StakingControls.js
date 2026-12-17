import { useCoreInfo } from 'lib/coreInfo';
import { stakeInfoQuery } from 'lib/session';
import { startStaking, stopStaking, keepStaking } from 'lib/staking';

import StakingDashboard from './StakingDashboard';
import TabContentWrapper from './ContentWrapper';

__ = __context('User.Staking');

export default function Staking() {
  const stakeInfo = stakeInfoQuery.use();
  const privateNet = useCoreInfo()?.private;

  if (privateNet) {
    return (
      <TabContentWrapper maxWidth={400} className="text-center">
        <span className="error">
          {__('Staking is not available in private network')}
        </span>
      </TabContentWrapper>
    );
  }

  return (
    <StakingDashboard
      onStart={() => startStaking(stakeInfo)}
      onStop={() => stopStaking(stakeInfo)}
      onKeep={() => keepStaking(stakeInfo)}
    />
  );
}
