import { addressBookAtom } from 'lib/addressBook';
// External
import { useAtomValue } from 'jotai';
import styled from '@emotion/styled';
import { useTheme } from '@emotion/react';
import { fade, mix } from 'utils/color';
import UT from 'lib/usageTracking';

// Internal Global
import { searchQueryAtom } from 'lib/addressBook';
import Icon from 'components/Icon';
import Button from 'components/Button';
import { TextField } from 'components/TextField';
import Tooltip from 'components/Tooltip';
import { openModal } from 'lib/ui';
import { useCoreConnected } from 'lib/coreInfo';
import AddEditContactModal from 'components/AddEditContactModal';
import { store } from 'lib/store';

// Icons
import exportIcon from 'icons/export.svg';
import downloadIcon from 'icons/download.svg';
import historyIcon from 'icons/history.svg';
import { exportContacts, pickAndImportContacts } from './transfer';
import addContactIcon from 'icons/add-contact.svg';
import searchIcon from 'icons/search.svg';

__ = __context('AddressBook');

const ControlIcon = styled(Icon)({
  width: 20,
  height: 20,
});

const SearchInput = styled(TextField)({
  marginLeft: '1em',
  fontSize: '.9375em',
  width: 200,
}, ({ theme }) => theme.modern && ({
  marginLeft: 'auto', width: 'min(420px, 100%)', minWidth: 0, flex: '0 1 420px',
  height: 42, borderRadius: 10, paddingLeft: 14,
  background: mix(theme.background, '#000000', 0.18), borderColor: fade(theme.primary, 0.8),
  '> svg': { width: 16, height: 16, flexShrink: 0, margin: 0, color: theme.primary },
  '> input': { flex: '1 1 0%', minWidth: 0, width: 0, paddingLeft: 10, fontSize: 13 },
  '&:focus-within': { borderColor: theme.primary },
  '@media (max-width: 600px)': { flexBasis: '100%', width: '100%' },
}));

const ToolbarButton = styled(Button)(({ theme }) => theme.modern && ({
  width: 42, height: 42, padding: 10, borderRadius: 10,
  color: theme.primary, background: fade(theme.primary, 0.94),
  '&:hover': { background: fade(theme.primary, 0.88), color: theme.primary },
}));

function SearchBox() {
  const { modern } = useTheme();

  const searchQuery = useAtomValue(searchQueryAtom);
  return (
    <SearchInput
      skin={modern ? 'filled-inverted' : 'underline'}
      aria-label={__('Search contact')}
      left={<Icon icon={searchIcon} className="mr0_4" />}
      placeholder={__('Search contact')}
      value={searchQuery}
      onChange={(e) => store.set(searchQueryAtom, e.target.value)}
    />
  );
}

export default function PanelControls() {
  const addressBook = useAtomValue(addressBookAtom);
  const coreConnected = useCoreConnected();

  return (
    <div className="flex center">
      {coreConnected && (
        <Tooltip.Trigger tooltip={__('New contact')}>
          <ToolbarButton
            aria-label={__('New contact')}
            skin="plain"
            className="relative"
            onClick={() => {
              openModal(AddEditContactModal);
            }}
          >
            <ControlIcon icon={addContactIcon} />
          </ToolbarButton>
        </Tooltip.Trigger>
      )}

      <Tooltip.Trigger tooltip={__('Export contacts')}>
        <ToolbarButton skin="plain" className="relative" aria-label={__('Export contacts')} disabled={!addressBook || !Object.keys(addressBook).length} onClick={() => { UT.ExportAddressBook(); exportContacts(addressBook); }}>
          <ControlIcon icon={exportIcon} />
        </ToolbarButton>
      </Tooltip.Trigger>

      <Tooltip.Trigger tooltip={__('Import contacts')}>
        <ToolbarButton skin="plain" className="relative" aria-label={__('Import contacts')} onClick={() => pickAndImportContacts()}>
          <ControlIcon icon={downloadIcon} />
        </ToolbarButton>
      </Tooltip.Trigger>

      <Tooltip.Trigger tooltip={__('Restore backup')}>
        <ToolbarButton skin="plain" className="relative" aria-label={__('Restore backup')} onClick={() => pickAndImportContacts({ restore: true })}>
          <ControlIcon icon={historyIcon} />
        </ToolbarButton>
      </Tooltip.Trigger>

      <SearchBox />
    </div>
  );
}
