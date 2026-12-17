//splits a command line into arguments, double or single quotes keep spaces together
export default function splitArgs(text: string) {
  const args: string[] = [];
  const pattern = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match;
  while ((match = pattern.exec(text || ''))) {
    args.push(match[1] ?? match[2] ?? match[3]);
  }
  return args;
}
