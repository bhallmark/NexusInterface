// External
import { useId, useRef, useState } from 'react';
import { useAtomValue } from 'jotai';
import styled from '@emotion/styled';
import { useTheme } from '@emotion/react';
import { fade } from 'utils/color';

// Internal
import Form from 'components/Form';
import { showNotification } from 'lib/ui';
import { confirm } from 'lib/dialog';
import { stopCore, startCore, restartCore } from 'lib/core';
import { coreInfoQuery, coreInfoPausedAtom } from 'lib/coreInfo';
import { store } from 'lib/store';
import {
  updateSettings,
  settingsAtom,
  Settings,
  SettingKeys,
} from 'lib/settings';
import { defaultSettings } from 'lib/settings/defaultSettings';
import { formSubmit } from 'lib/form';
import Button from 'components/Button';
import Switch from 'components/Switch';

import { useSettingsTab } from '../atoms';
import EmbeddedCoreSettings from './EmbeddedCoreSettings';
import RemoteCoreSettings from './RemoteCoreSettings';

__ = __context('Settings.Core');

const RestartPrompt = styled.div(({ theme }) => ({
  position: 'absolute',
  bottom: 0,
  left: 0,
  right: 0,
  background: theme.lower(theme.background, 0.3),
  borderTop: `1px solid ${theme.mixer(0.5)}`,
  paddingTop: 10,
  marginRight: 6,
  zIndex: 1,
  ...(theme.modern && {
    position: 'sticky', bottom: -20, marginRight: 0, marginTop: 20,
    padding: 16, borderRadius: 12, background: theme.background,
    border: `1px solid ${fade(theme.primary, 0.75)}`,
    'button': { height: 34, borderRadius: 8, fontSize: 12, padding: '0 12px' },
  }),
}));

const RestartContainer = styled.div({
  maxWidth: 750,
  margin: '0 auto',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
}, ({ theme }) => theme.modern && ({ maxWidth: 'none', gap: 16, flexWrap: 'wrap', fontSize: 13 }));

const CoreModes = styled.div({
  display: 'flex',
  justifyContent: 'center',
  marginTop: 10,
  marginBottom: 20,
}, ({ theme }) => theme.modern && ({
  justifyContent: 'flex-start', gap: 8, marginTop: 0, marginBottom: 16, flexWrap: 'wrap',
  padding: 8, borderRadius: 12, border: `1px solid ${fade(theme.primary, 0.82)}`, background: fade(theme.background, 0.25),
  '> button': { height: 34, borderRadius: 8, marginLeft: 0, padding: '0 14px', fontSize: 12 },
}));

const styledButton = styled(Button);

const EmbeddedMode = styledButton<{ active?: boolean }>(
  {
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
    position: 'relative',
  },
  ({ active }) =>
    active && {
      zIndex: 1,
      cursor: 'default',
    }
);

const ManualMode = styledButton<{ active?: boolean }>(
  {
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
    marginLeft: -1,
    position: 'relative',
  },
  ({ active }) =>
    active && {
      zIndex: 1,
      cursor: 'default',
    }
);

/**
 *  Keys to change in the settings. Have a key here and set the name field to the same key to connect it.
 */
const formKeys = [
  'liteMode',
  'safeMode',
  'enableMining',
  'ipMineWhitelist',
  'enableStaking',
  'pooledStaking',
  'multiUser',
  'verboseLevel',
  'testnetIteration',
  'privateTestnet',
  'avatarMode',
  'coreDataDir',
  'allowAdvancedCoreOptions',
  'advancedCoreParams',
  'manualDaemonIP',
  'manualDaemonApiSSL',
  'manualDaemonApiPort',
  'manualDaemonApiPortSSL',
  'manualDaemonApiUser',
  'manualDaemonApiPassword',
  'manualDaemonLogOutOnClose',
  'embeddedCoreUseNonSSL',
  'embeddedCoreApiPort',
  'embeddedCoreApiPortSSL',
] as const;

const requiredKeys: string[] = [
  'coreDataDir',
  'verboseLevel',
  'manualDaemonIP',
  'manualDaemonApiPort',
  'manualDaemonApiPortSSL',
];

const getInitialValues = (() => {
  let lastOutput: Partial<Settings> | undefined = undefined;
  let lastInput: Partial<Settings> | undefined = undefined;

  return (settings: Partial<Settings>) => {
    if (settings === lastInput) return lastOutput;

    let changed = false;
    const output: Partial<Record<SettingKeys, any>> = {};
    formKeys.forEach((key) => {
      if (!lastOutput || settings[key] !== lastOutput[key]) {
        changed = true;
      }
      output[key] = settings[key];
    });

    lastInput = settings;
    if (changed) {
      return (lastOutput = output);
    } else {
      return lastOutput;
    }
  };
})();

export default function SettingsCore() {
  const { modern } = useTheme();
  useSettingsTab('Core');
  const switchId = useId();
  const settings = useAtomValue(settingsAtom);
  const { manualDaemon } = settings;
  const [restartCoreOnSave, setRestartCoreOnSave] = useState(true);
  const handleRestartSwitch = () => {
    setRestartCoreOnSave(!restartCoreOnSave);
  };

  const [switchingCore, setSwitchingCore] = useState(false);
  const switchingRef = useRef(false);

  const switchToEmbedded = async (restartForm: () => void) => {
    if (switchingRef.current) return;
    switchingRef.current = true;
    setSwitchingCore(true);
    try {
      const confirmed = await confirm({
        question: __('Exit remote Core mode?'),
        note: __('(This will restart your Core)'),
      });
      if (!confirmed) return;
      restartForm();
      //startCore skips while manualDaemon is still on
      updateSettings({ manualDaemon: false });
      await startCore();
      coreInfoQuery.refetch();
    } finally {
      switchingRef.current = false;
      setSwitchingCore(false);
    }
  };

  const switchToRemote = async (restartForm: () => void) => {
    if (switchingRef.current) return;
    switchingRef.current = true;
    setSwitchingCore(true);
    try {
      const confirmed = await confirm({
        question: __('Enter remote Core mode?'),
        note: __(
          '(Remote core will continue to run, but internal core will restart)'
        ),
      });
      if (!confirmed) return;
      restartForm();
      //forRestart keeps the core info polling on for the remote core
      await stopCore(true);
      updateSettings({ manualDaemon: true });
      //a stop from the menu earlier paused the core info, the remote core must be polled
      store.set(coreInfoPausedAtom, false);
      coreInfoQuery.refetch();
    } finally {
      switchingRef.current = false;
      setSwitchingCore(false);
    }
  };

  return (
    <>
      <Form
        name="coreSettings"
        persistState
        initialValues={getInitialValues(settings)}
        keepDirtyOnReinitialize={false}
        onSubmit={formSubmit({
          submit: (updatedSettings) => {
            Object.keys(updatedSettings).forEach((key) => {
              let value: any = updatedSettings[key as SettingKeys];
              //a cleared field goes back to its default, the core cannot start with an empty one
              if (
                requiredKeys.includes(key) &&
                (value === undefined || value === null || String(value).trim() === '')
              ) {
                value = defaultSettings[key as SettingKeys];
              }
              if (key === 'manualDaemonIP' && typeof value === 'string') {
                value = value.trim().replace(/^[a-z]+:\/\//i, '').replace(/\/+$/, '');
              }
              if (value !== settings[key as SettingKeys]) {
                updateSettings({ [key]: value });
              }
            });
          },
          onSuccess: () => {
            showNotification(__('Core settings saved'), 'success');
            if (!manualDaemon && restartCoreOnSave) {
              showNotification(__('Restarting Core...'));
              restartCore();
            }
          },
          errorMessage: __('Error saving settings'),
        })}
        subscription={{ dirty: true }}
        render={({ dirty, form }) => (
          <div style={{ paddingBottom: dirty ? 55 : 0 }}>
            <CoreModes>
              <EmbeddedMode
                aria-pressed={!manualDaemon}
                skin={manualDaemon ? 'default' : 'filled-primary'}
                active={!manualDaemon}
                disabled={switchingCore}
                onClick={
                  manualDaemon
                    ? () => switchToEmbedded(form.restart)
                    : undefined
                }
              >
                {__('Embedded Core')}
              </EmbeddedMode>
              <ManualMode
                aria-pressed={!!manualDaemon}
                skin={manualDaemon ? 'filled-primary' : 'default'}
                active={manualDaemon}
                disabled={switchingCore}
                onClick={
                  manualDaemon ? undefined : () => switchToRemote(form.restart)
                }
              >
                {__('Remote Core')}
              </ManualMode>
            </CoreModes>

            {!manualDaemon && <EmbeddedCoreSettings />}

            {!!manualDaemon && <RemoteCoreSettings />}

            {!!dirty && (
              <RestartPrompt>
                <RestartContainer>
                  <div className="flex center">
                    {!manualDaemon && (
                      <>
                        <Switch
                          id={switchId}
                          checked={restartCoreOnSave}
                          onChange={handleRestartSwitch}
                          style={{ fontSize: '0.7em' }}
                        />
                        &nbsp;
                        <label
                          htmlFor={switchId}
                          style={{
                            cursor: 'pointer',
                            opacity: restartCoreOnSave ? 1 : 0.7,
                          }}
                        >
                          {__('Restart Core for these changes to take effect')}
                        </label>
                      </>
                    )}
                  </div>

                  <Form.SubmitButton skin={modern ? 'filled-primary' : undefined}>{__('Save settings')}</Form.SubmitButton>
                </RestartContainer>
              </RestartPrompt>
            )}
          </div>
        )}
      />
    </>
  );
}
