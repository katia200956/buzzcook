// Soft shade at the back of the vegetable drawer and the freezer drawers, drawn over the products,
// so the back of each drawer is a little darker, as it is in a real fridge.
type Box = [number, number, number, number];
export const BACK_SHADE = require('../../assets/fridge/front/back_shade.webp');
export const BACKS: Record<string, Box[]> = {
  classic: [[126, 560, 424, 110], [124, 731, 430, 138], [124, 881, 430, 130]],
  french: [[354, 560, 424, 110], [352, 731, 430, 138], [352, 881, 430, 130]],
  side: [[643, 560, 263, 110]],
};
