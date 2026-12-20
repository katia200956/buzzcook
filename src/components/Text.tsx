import { Children, ReactNode } from 'react';
import { Platform, Text as RNText, TextProps } from 'react-native';

const NB = '\u00A0';
// Short words that must not hang alone at the end of a line: they stay with the word after them.
const SHORT = 'і|й|та|а|в|у|з|із|зі|на|до|по|за|від|для|без|про|при|під|над|не|ні|чи|що|як|це|о|б|би|ж|же|де|зо|ще|вже|або|але';
const GLUE = new RegExp(`(^|[\\s${NB}(«"])(${SHORT})[ ]+(?=\\S)`, 'giu');

// Ukrainian line-break rules for one string: a preposition, conjunction or particle is tied to the
// next word, a number to its unit ("200 г", "20 хв"), and a dash to the word before it.
export function nice(s: string): string {
  if (s.length < 4 || !s.includes(' ')) return s;
  let out = s;
  // Twice: neighbours such as "і в холодильнику" share the space the first pass has just consumed.
  for (let i = 0; i < 2; i++) out = out.replace(GLUE, (_, a: string, w: string) => `${a}${w}${NB}`);
  return out
    .replace(/(\d)[ ]+(?=[^\s\d]{1,5}(?:[\s.,;:)]|$))/gu, `$1${NB}`)
    .replace(/[ ]+([—–])/gu, `${NB}$1`);
}

const tidy = (c: ReactNode): ReactNode => (typeof c === 'string' ? nice(c) : c);
const WEB = Platform.OS === 'web';

// The app's Text: the same as React Native's, with the line-break rules applied to every string in it.
// On the web only the wrap *style* is set: the `text-wrap` shorthand would also switch wrapping back on
// and break one-line labels that must cut off with an ellipsis.
// `balance` evens out the lines of a short heading, so a title never leaves one word alone below.
export function Text({ children, balance, style, ...rest }: TextProps & { balance?: boolean }) {
  const kids = Array.isArray(children) ? Children.map(children, tidy) : tidy(children);
  return (
    <RNText textBreakStrategy="balanced" lineBreakStrategyIOS="standard" {...rest} style={WEB ? [{ textWrapStyle: balance ? 'balance' : 'pretty' } as object, style] : style}>
      {kids}
    </RNText>
  );
}
