//single spaces between words, extra spaces or a new line from pasting are dropped
export const phraseWords = (text: string) =>
  String(text || '').trim().split(/\s+/).join(' ');

//phrases saved by older versions can hold the typed spacing, so try that too if the clean one fails
export async function withPhrase<T>(
  typed: string,
  call: (phrase: string) => Promise<T>
): Promise<T> {
  const clean = phraseWords(typed);
  try {
    return await call(clean);
  } catch (err) {
    if (typed && typed !== clean) return await call(typed);
    throw err;
  }
}
