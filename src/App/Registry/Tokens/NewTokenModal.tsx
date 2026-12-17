import styled from '@emotion/styled';

import Form from 'components/Form';
import ControlledModal from 'components/ControlledModal';
import Button from 'components/Button';
import FormField from 'components/FormField';
import { formSubmit, checkAll, useFieldValue } from 'lib/form';
import { confirm, confirmPin } from 'lib/dialog';
import { callAPI } from 'lib/api';
import { accountsQuery, tokensQuery } from 'lib/user';
import { openModal, showNotification } from 'lib/ui';
import NewAccountModal from 'components/NewAccountModal';

import { createTokenFee, createGlobalNameFee } from 'lib/fees';
import UT from 'lib/usageTracking';

__ = __context('User.Tokens.NewToken');

const SubLabel = styled.span(({ theme }) => ({
  marginLeft: '1em',
  fontSize: '75%',
  color: theme.mixer(0.5),
}));

function FeeMessage() {
  const supply = useFieldValue('supply');
  const decimals = useFieldValue('decimals');
  const name = useFieldValue('name');
  const tokenFee = createTokenFee(supply, decimals);
  return (
    <>
      {__(`There is a %{tokenfee} NXS token creation fee, based on supply`, {
        tokenfee: tokenFee,
      })}
      {!!String(name || '').trim() && (
        <div className="mt0_4">
          <strong>
            {__('Total with the name: %{total} NXS', {
              total: tokenFee + createGlobalNameFee,
            })}
          </strong>
        </div>
      )}
    </>
  );
}

const initialValues = {
  name: '',
  supply: 0,
  decimals: 2,
};

const isInteger = (value: any) =>
  !Number.isInteger(Number(value)) ? __('Must be an integer') : undefined;

//the core takes 0 to 8 and uses 2 when none is given
const decimalsCheck = (value: any) =>
  value === undefined || value === null || String(value).trim() === ''
    ? undefined
    : /^\d$/.test(String(value).trim()) && +value <= 8
    ? undefined
    : __('Enter a whole number from 0 to 8');

const positiveNumber = (value: any) =>
  value <= 0 ? __('Supply cannot be zero or negative') : undefined;

export default function NewTokenModal() {
  return (
    <ControlledModal maxWidth={400}>
      {(closeModal) => (
        <>
          <ControlledModal.Header>{__('New Token')}</ControlledModal.Header>
          <ControlledModal.Body>
            <Form
              name="new_token"
              initialValues={initialValues}
              onSubmit={formSubmit({
                submit: async ({ name, supply, decimals }) => {
                  if (!name) {
                    const confirmed = await confirm({
                      question: __('Create a token without a name?'),
                      note: __('Adding a name costs a NXS fee'),
                      labelYes: __("That's Ok"),
                      labelNo: __('Cancel'),
                    });

                    if (!confirmed) return undefined;
                  }

                  const pin = await confirmPin();
                  if (pin) {
                    const params: {
                      pin: string;
                      supply: number;
                      decimals: number;
                      name?: string;
                    } = { pin, supply, decimals };
                    if (name) params.name = name;
                    return await callAPI('finance/create/token', params);
                  }
                  return undefined;
                },
                onSuccess: async (result: any, { name }) => {
                  if (!result) return; // Submission was cancelled
                  UT.CreateNewItem('token');
                  showNotification(
                    __('New token %{token} has been created', {
                      token: name,
                    }),
                    'success'
                  );
                  tokensQuery.refetch();
                  closeModal();
                  const createAccount = await confirm({
                    question: __(
                      'You have successfully created token %{token} ! Would you like to make an account for this token?',
                      { token: name }
                    ),
                    labelYes: __('Yes'),
                    labelNo: __('No'),
                  });

                  if (createAccount) {
                    openModal(
                      NewAccountModal,
                      name
                        ? { tokenName: name }
                        : { tokenAddress: result.address }
                    );
                  }

                  accountsQuery.refetch();
                },
                errorMessage: __('Error creating token'),
              })}
            >
              <FeeMessage />

              <FormField connectLabel label={__('Token name')}>
                <>
                  <SubLabel>
                    {__('A token name is a global name: %{tokenFee} NXS (Optional)', {
                      tokenFee: createGlobalNameFee,
                    })}
                  </SubLabel>
                  <Form.TextField
                    name="name"
                    placeholder={__("New tokens's name")}
                  />
                </>
              </FormField>
              <FormField connectLabel label={__('Supply')}>
                <>
                  <SubLabel> {__('Max amount of tokens available')}</SubLabel>
                  <Form.TextField
                    name="supply"
                    type="number"
                    min={1}
                    placeholder={'10000'}
                    validate={checkAll(isInteger, positiveNumber)}
                  />
                </>
              </FormField>
              <FormField connectLabel label={__('Decimal')}>
                <>
                  <SubLabel>
                    {__('Decimal places, from 0 to 8 (2 when empty)')}{' '}
                  </SubLabel>
                  <Form.TextField name="decimals" placeholder={'2'} validate={decimalsCheck} />
                </>
              </FormField>

              <div className="mt3 flex space-between">
                <Button
                  onClick={() => {
                    closeModal();
                  }}
                >
                  {__('Cancel')}
                </Button>
                <Form.SubmitButton skin="primary">
                  {__('Create token')}
                </Form.SubmitButton>
              </div>
            </Form>
          </ControlledModal.Body>
        </>
      )}
    </ControlledModal>
  );
}
