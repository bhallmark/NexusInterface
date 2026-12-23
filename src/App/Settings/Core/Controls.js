import { useState } from 'react';
import { useTheme } from '@emotion/react';
import Form from 'components/Form';
import { TextField } from 'components/TextField';
import Button from 'components/Button';
import Icon from 'components/Icon';
import visibleIcon from 'icons/visible.svg';
import invisibleIcon from 'icons/invisible.svg';

__ = __context('Settings.Core');

function Input({ component: Component, style, ...props }) {
  const { modern } = useTheme();
  return <Component {...props} skin={modern ? 'filled-inverted' : 'underline'} style={modern ? { ...style, width: props.type === 'number' ? 100 : 280, maxWidth: '100%', minHeight: 36, borderRadius: 8, fontSize: 12 } : style} />;
}

export const CoreInput = (props) => <Input component={Form.TextField} {...props} />;
//empty keeps the default port
export const portCheck = (value) =>
  value === undefined || value === null || String(value).trim() === '' || (/^\d+$/.test(String(value).trim()) && +value >= 1 && +value <= 65535)
    ? undefined
    : __('Enter a port number from 1 to 65535');
//hidden until the eye button is clicked
export function MaskedCoreInput(props) {
  const [shown, setShown] = useState(false);
  return <CoreInput {...props} type={shown ? 'text' : 'password'} right={<Button skin="plain" type="button" onClick={() => setShown(!shown)} tabIndex={-1}><Icon icon={shown ? visibleIcon : invisibleIcon} /></Button>} />;
}

export const StaticCoreInput = (props) => <Input component={TextField} {...props} />;

export function CoreButton({ style, ...props }) {
  const { modern } = useTheme();
  return <Button {...props} style={modern ? { ...style, height: 34 } : style} />;
}
