// External
import { useEffect, useMemo, useRef } from 'react';
import { useForm } from 'react-final-form';
import { getIn } from 'final-form';
import styled from '@emotion/styled';

// Internal
import Form from 'components/Form';
import Button from 'components/Button';
import FormField from 'components/FormField';
import { NativeLink } from 'components/Link';
import TokenName from 'components/TokenName';
import { useSource } from 'lib/send';
import { marketDataQuery } from 'lib/market';

__ = __context('Send');

const floatRegex = /^[0-9]+(\.[0-9]*)?$/;

const Wrapper = styled.div({
  display: 'flex',
  alignItems: 'flex-start',
  minWidth: 0,
});

const DashboardAmount = styled.div({
  display: 'flex', alignItems: 'flex-start', gap: 18, flexWrap: 'wrap',
  '> div': { flex: '1 1 100%', minWidth: 0 },
  '.amount-row': { display: 'grid', gridTemplateColumns: '78px minmax(0, 1fr)', alignItems: 'center', gap: 18, marginTop: 0 },
  '.amount-row > .relative': { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 18, alignItems: 'center' },
  '.amount-row label': { margin: 0 },
  '.amount-row button': { minHeight: 42, borderRadius: 9, padding: '0 18px' },
  '.amount-unit': { padding: '0 12px', fontSize: 13 },
  '@container send-fields (max-width: 560px)': { '.amount-row, .amount-row > .relative': { gap: 12 } },
  '@container send-fields (max-width: 380px)': { '.amount-row': { gridTemplateColumns: 'minmax(0, 1fr)' }, '.amount-row button': { padding: '0 12px' }, '.amount-unit': { padding: '0 8px' } },
});

const AmountInput = styled(Form.TextField)(({ theme }) => theme.modern && ({
  borderRadius: 9, minHeight: 42,
  input: { minWidth: 0 },
  'input:focus-visible': { outline: 'none' },
}));

const AmountFieldWrapper = styled.div({
  flex: '1 1 100px',
  minWidth: 0,
});

const FiatAmountFieldWrapper = styled.div({
  flex: '1 1 100px',
  minWidth: 0,
});

const SendAllLink = styled(NativeLink)({
  textTransform: 'uppercase',
  marginLeft: '1em',
  fontSize: '.9em',
  verticalAlign: 'middle',
});

const EqualSign = styled.div(({ theme }) => ({
  flex: '0 0',
  display: 'flex',
  alignItems: 'flex-end',
  padding: '.1em .4em',
  marginTop: '2em',
  fontSize: '1.2em',
  color: theme.mixer(0.5),
}));

// const nxsToFiat = (value: string, price: number) => {
//   if (price) {
//     if (floatRegex.test(value)) {
//       const nxs = parseFloat(value);
//       const fiat = nxs * price;
//       return fiat.toFixed(2);
//     }
//   }
//   return null;
// };

//a comma is taken as the decimal point, the core gets the same number the user sees
const amountCheck =
  (decimals: number | undefined, balance: number | undefined) =>
  (value: string) => {
    const raw = String(value ?? '').trim();
    //1,000 could be a thousand or one, never guess with money
    if (/^[1-9]\d{0,2},\d{3}$/.test(raw)) {
      return __('Unclear amount: use a dot for decimals (1.5) and no thousands separator (1000)');
    }
    const text = raw.replace(',', '.');
    if (!/^(\d+(\.\d*)?|\.\d+)$/.test(text) || !(parseFloat(text) > 0)) {
      return __('Invalid amount');
    }
    const fraction = text.split('.')[1] || '';
    if (Number.isInteger(decimals) && fraction.length > (decimals as number)) {
      return __('Use at most %{decimals} decimal places', { decimals });
    }
    if (typeof balance === 'number' && parseFloat(text) > balance) {
      return __('Amount is more than the available balance');
    }
    return undefined;
  };

// function FiatValue({ fieldName, source }) {
//   const value = useFieldValue(fieldName);
//   const price = useSelector((state) => state.market?.price);
//   const currency = useSelector((state) => state.market?.currency);
//   const isInNXS = (source?.account?.token || source?.token?.address) === '0';
//   const fiat = isInNXS && nxsToFiat(value, price);

//   return fiat ? `≈ ${fiat} ${currency}` : null;
// }

export default function AmountField({
  parentFieldName, dashboard = false,
}: {
  parentFieldName: string; dashboard?: boolean;
}) {
  const source = useSource();
  const marketData = marketDataQuery.use();
  const { price, currency } = marketData || {};
  const form = useForm();
  const fullAmount = (source?.account || source?.token)?.balance;
  const sourceDecimals =
    source?.token?.decimals ??
    (source?.account as any)?.decimals ??
    (source?.account?.token === '0' ? 6 : undefined);
  //plain digits, String(5e-7) would give 5e-7 which the amount check refuses
  const fullAmountText =
    typeof fullAmount === 'number'
      ? (() => {
          const text = fullAmount.toFixed(sourceDecimals ?? 6);
          return text.includes('.') ? text.replace(/\.?0+$/, '') : text;
        })()
      : fullAmount;
  const validateAmount = useMemo(
    () => amountCheck(sourceDecimals, fullAmount),
    [sourceDecimals, fullAmount]
  );
  const amountFieldName = parentFieldName + '.amount';
  const fiatAmountFieldName = parentFieldName + '.fiatAmount';

  const prevValuesRef = useRef<Record<string, any>>(null);
  const cascadingRef = useRef(false);
  useEffect(() =>
    form.subscribe(
      ({ values }) => {
        if (prevValuesRef.current) {
          const amount = getIn(values, amountFieldName);
          const fiatAmount = getIn(values, fiatAmountFieldName);
          const oldAmount = getIn(prevValuesRef.current, amountFieldName);
          const oldFiatAmount = getIn(
            prevValuesRef.current,
            fiatAmountFieldName
          );
          if (amount !== oldAmount) {
            if (cascadingRef.current) {
              cascadingRef.current = false;
            } else if (floatRegex.test(amount) && price) {
              const nxs = parseFloat(amount);
              const fiat = nxs * price;
              form.change(fiatAmountFieldName, fiat.toFixed(2));
              cascadingRef.current = true;
            }
          } else if (fiatAmount !== oldFiatAmount) {
            if (cascadingRef.current) {
              cascadingRef.current = false;
            } else if (floatRegex.test(fiatAmount) && price) {
              const fiat = parseFloat(fiatAmount);
              const nxs = fiat / price;
              form.change(amountFieldName, nxs.toFixed(6));
              cascadingRef.current = true;
            }
          }
        }
        prevValuesRef.current = values;
      },
      { values: true }
    )
  );

  if (dashboard) return <DashboardAmount>
    <FormField connectLabel className="amount-row" label={__('Amount')}>
      {(inputId) => <>
        <AmountInput id={inputId} name={amountFieldName} skin="filled-inverted" placeholder="0.00000" validate={validateAmount}
          right={<span className="amount-unit">{source ? TokenName.from(source) : 'NXS'}</span>} />
        <Button type="button" skin="primary" disabled={!fullAmount} onClick={() => form.change(amountFieldName, fullAmountText)}>{__('MAX')}</Button>
      </>}
    </FormField>
    {!!currency && !!price && source?.account?.token === '0' && <FormField connectLabel label={__('%{currency} amount', { currency: currency })}><AmountInput name={fiatAmountFieldName} skin="filled-inverted" placeholder="0.00" /></FormField>}
  </DashboardAmount>;

  return (
    <Wrapper>
      <AmountFieldWrapper>
        <FormField
          connectLabel
          label={
            <span style={{ whiteSpace: 'nowrap' }}>
              <span className="v-align">
                {source
                  ? __('%{currency} amount', {
                      currency: source.token
                        ? TokenName.from({ token: source.token })
                        : TokenName.from({ account: source.account }),
                    })
                  : __('Amount')}
              </span>
              {!!fullAmount && (
                <SendAllLink
                  onClick={(evt) => {
                    evt.preventDefault();
                    form.change(amountFieldName, fullAmountText);
                  }}
                >
                  {__('All')}
                </SendAllLink>
              )}
            </span>
          }
        >
          {/* <Tooltip.Trigger
            tooltip={<FiatValue fieldName={amountFieldName} source={source} />}
          > */}
          <AmountInput
            name={amountFieldName}
            skin="filled-inverted"
            // config={{
            //   format: (value) => {
            //     if (value && typeof value === 'string') {
            //       return value.replace(',', '.');
            //     }
            //     return value;
            //   },
            // }}
            placeholder="0.00000"
            validate={validateAmount}
          />
          {/* </Tooltip.Trigger> */}
        </FormField>
      </AmountFieldWrapper>

      {!!currency && !!price && source?.account?.token === '0' && (
        <>
          <EqualSign>≈</EqualSign>

          <FiatAmountFieldWrapper>
            <FormField
              connectLabel
              label={
                <span style={{ whiteSpace: 'nowrap' }}>
                  <span className="v-align">
                    {__('%{currency} amount', { currency: currency })}
                  </span>
                </span>
              }
            >
              <AmountInput
                name={fiatAmountFieldName}
                skin="filled-inverted"
                placeholder="0.00"
              />
            </FormField>
          </FiatAmountFieldWrapper>
        </>
      )}
    </Wrapper>
  );
}
