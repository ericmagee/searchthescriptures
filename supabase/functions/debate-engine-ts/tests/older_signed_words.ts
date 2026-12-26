/** For a test of the words and results of before: the judges' new signed words are off until that test has ended. */
export function olderSignedWords(t: { after(fn: () => void): void }): void {
  const was = process.env.JUDGES_NEW_SIGNED_WORDS_ENABLED;
  process.env.JUDGES_NEW_SIGNED_WORDS_ENABLED = 'false';
  t.after(() => {
    if (was === undefined) delete process.env.JUDGES_NEW_SIGNED_WORDS_ENABLED;
    else process.env.JUDGES_NEW_SIGNED_WORDS_ENABLED = was;
  });
}
