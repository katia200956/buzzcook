import { keyNutrition, sumNutrition } from './nutrition';

// What a person may add to a planned dish for themselves: an egg on the toast, tomatoes on the side.
// Each add-on is a fridge/shopping-list ingredient (so it is bought and taken out of the fridge),
// with the step one tap adds. Calories come from nutrition.ts.
type Addon = { key: string; step: number };
export const ADDONS: Addon[] = [
  { key: 'egg', step: 1 },
  { key: 'avocado', step: 0.5 },
  { key: 'tomato', step: 1 },
  { key: 'cherry', step: 50 },
  { key: 'cucumber', step: 1 },
  { key: 'bellpepper', step: 1 },
  { key: 'spinach', step: 30 },
  { key: 'lettuce', step: 30 },
  { key: 'feta', step: 30 },
  { key: 'parmesan', step: 10 },
  { key: 'cottage', step: 50 },
  { key: 'yogurt', step: 50 },
  { key: 'sourcream', step: 20 },
  { key: 'bread', step: 40 },
  { key: 'chickenbreast', step: 100 },
  { key: 'salmon', step: 80 },
  { key: 'tuna', step: 50 },
  { key: 'olives', step: 20 },
  { key: 'banana', step: 1 },
  { key: 'blueberry', step: 50 },
  { key: 'raspberry', step: 50 },
  { key: 'strawberry', step: 5 },
  { key: 'walnut', step: 15 },
  { key: 'granola', step: 30 },
];
export const addonOf = (key: string) => ADDONS.find((a) => a.key === key);

// Calories and macros of one add-on amount.
export const addonNutrition = (key: string, n: number) => keyNutrition(key, n);
export const addsNutrition = (add: [string, number][] = []) => sumNutrition(add);
