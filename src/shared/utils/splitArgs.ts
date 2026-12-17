//splits a command line into arguments, quotes keep spaces together and are removed
//name="My Savings" gives name=My Savings, as a shell would pass it
export default function splitArgs(text: string) {
  const tokens = String(text || '').match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) || [];
  return tokens.map((token) =>
    token.replace(/"([^"]*)"|'([^']*)'/g, (_m, a, b) => a ?? b)
  );
}
