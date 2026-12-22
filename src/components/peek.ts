import type { Recipe } from '../data';
import { thud } from './motion';

// The quick look that a long press on a dish opens. Any dish can ask for it from wherever it is;
// the one host on the home screen answers.
let show: ((r: Recipe) => void) | null = null;
export const setPeekHost = (fn: ((r: Recipe) => void) | null) => {
  show = fn;
};
export const peek = (r: Recipe) => {
  if (!show) return;
  thud();
  show(r);
};
