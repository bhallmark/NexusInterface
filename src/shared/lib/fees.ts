export const asset = (bytes: number) => 0.01 * bytes;

export const createTokenFee = (supply: number, decimal: number = 0) => {
  //as the core: 100 NXS for each whole digit of the supply in base units above 2, at least 1 NXS
  const totalSupply = Number(supply) * Math.pow(10, Number(decimal) || 0);
  const digits = Math.floor(Math.log10(totalSupply));
  const fee = Number.isFinite(digits) ? (digits - 2) * 100 : 0;
  return fee > 0 ? fee : 1;
};

export const createNamespaceFee = 1000;

export const createGlobalNameFee = 2000;

export const createNamespacedNameFee = 1;

export const createLocalNameFee = 1;
