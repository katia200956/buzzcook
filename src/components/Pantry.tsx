// The two pantry racks that stand right beside the fridge: black steel frame, light oak shelves and
// real product photos (jars of pasta and grains, bread, baskets of potatoes; coffee, honey, spices,
// sweets, tins). Each rack picture is cut out of its studio background, and every product is its own
// cut-out layer standing in a slot, exactly like the products inside the fridge.
// Both pictures are 1168 tall, the same as the fridge photos, so one scale fits all three.

type Box = [number, number, number, number];
export type Rack = { img: number; W: number; H: number; slots: Record<string, Box> };

export const RACK_SPRITE: Record<string, number> = {
  pasta: require('../../assets/fridge/rack/pasta.webp'),
  rice: require('../../assets/fridge/rack/rice.webp'),
  buckwheat: require('../../assets/fridge/rack/buckwheat.webp'),
  oats: require('../../assets/fridge/rack/oats.webp'),
  lentils: require('../../assets/fridge/rack/lentils.webp'),
  flour: require('../../assets/fridge/rack/flour.webp'),
  ryebread: require('../../assets/fridge/rack/ryebread.webp'),
  baguette: require('../../assets/fridge/rack/baguette.webp'),
  spaghetti: require('../../assets/fridge/rack/spaghetti.webp'),
  potato_r: require('../../assets/fridge/rack/potato_r.webp'),
  onion_r: require('../../assets/fridge/rack/onion_r.webp'),
  garlic_r: require('../../assets/fridge/rack/garlic_r.webp'),
  coffee: require('../../assets/fridge/rack/coffee.webp'),
  tea: require('../../assets/fridge/rack/tea.webp'),
  honey: require('../../assets/fridge/rack/honey.webp'),
  sugar: require('../../assets/fridge/rack/sugar.webp'),
  spices: require('../../assets/fridge/rack/spices.webp'),
  salt: require('../../assets/fridge/rack/salt.webp'),
  cookies: require('../../assets/fridge/rack/cookies.webp'),
  chocolate: require('../../assets/fridge/rack/chocolate.webp'),
  walnuts: require('../../assets/fridge/rack/walnuts.webp'),
  cans: require('../../assets/fridge/rack/cans.webp'),
  sunoil: require('../../assets/fridge/rack/sunoil.webp'),
  apples_r: require('../../assets/fridge/rack/apples_r.webp'),
  // Every grain, bean and pasta in the same glass jar with an oak lid, to put on the racks.
  rice_brown: require('../../assets/fridge/jars/rice_brown.webp'),
  basmati: require('../../assets/fridge/jars/basmati.webp'),
  rice_sushi: require('../../assets/fridge/jars/rice_sushi.webp'),
  rice_wild: require('../../assets/fridge/jars/rice_wild.webp'),
  oats_quick: require('../../assets/fridge/jars/oats_quick.webp'),
  millet: require('../../assets/fridge/jars/millet.webp'),
  bulgur: require('../../assets/fridge/jars/bulgur.webp'),
  couscous: require('../../assets/fridge/jars/couscous.webp'),
  quinoa: require('../../assets/fridge/jars/quinoa.webp'),
  semolina: require('../../assets/fridge/jars/semolina.webp'),
  pearl_barley: require('../../assets/fridge/jars/pearl_barley.webp'),
  barley_grits: require('../../assets/fridge/jars/barley_grits.webp'),
  corn_grits: require('../../assets/fridge/jars/corn_grits.webp'),
  wheat_grits: require('../../assets/fridge/jars/wheat_grits.webp'),
  lentils_green: require('../../assets/fridge/jars/lentils_green.webp'),
  chickpeas: require('../../assets/fridge/jars/chickpeas.webp'),
  beans_white: require('../../assets/fridge/jars/beans_white.webp'),
  beans_red: require('../../assets/fridge/jars/beans_red.webp'),
  split_peas: require('../../assets/fridge/jars/split_peas.webp'),
  mung: require('../../assets/fridge/jars/mung.webp'),
  penne_whole: require('../../assets/fridge/jars/penne_whole.webp'),
  fettuccine: require('../../assets/fridge/jars/fettuccine.webp'),
  egg_noodles: require('../../assets/fridge/jars/egg_noodles.webp'),
  rice_noodles: require('../../assets/fridge/jars/rice_noodles.webp'),
  udon: require('../../assets/fridge/jars/udon.webp'),
  soba: require('../../assets/fridge/jars/soba.webp'),
  lasagna: require('../../assets/fridge/jars/lasagna.webp'),
};

// Slot ids carry the rack letter ("L:pasta") so they never clash with the fridge's slots.
const pre = (side: string, o: Record<string, Box>) => Object.fromEntries(Object.entries(o).map(([k, b]) => [`${side}:${k}`, b]));

export const RACKS: Record<'L' | 'R', Rack> = {
  L: {
    img: require('../../assets/fridge/rack/rackL.webp'),
    W: 545,
    H: 1168,
    slots: pre('L', {
      pasta: [22, 146, 164, 158], rice: [189, 159, 164, 148], buckwheat: [357, 159, 130, 145],
      oats: [22, 388, 164, 153], lentils: [189, 388, 164, 153], flour: [357, 388, 167, 153],
      ryebread: [32, 679, 167, 91], baguette: [203, 682, 186, 88], spaghetti: [393, 588, 124, 182],
      potato_r: [37, 871, 165, 121], onion_r: [205, 872, 166, 120], garlic_r: [374, 923, 140, 70],
    }),
  },
  R: {
    img: require('../../assets/fridge/rack/rackR.webp'),
    W: 523,
    H: 1168,
    slots: pre('R', {
      coffee: [21, 147, 160, 149], tea: [185, 171, 145, 123], honey: [333, 170, 151, 128],
      sugar: [21, 376, 129, 132], spices: [155, 404, 193, 104], salt: [351, 376, 133, 132],
      cookies: [38, 563, 131, 163], chocolate: [172, 658, 161, 68], walnuts: [337, 563, 146, 163],
      cans: [54, 819, 114, 150], sunoil: [172, 772, 96, 197], apples_r: [272, 820, 211, 149],
    }),
  },
};
