import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Text } from './Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, fontMedium, useTheme } from '../theme';
import { useScale } from './scale';
import { Sheet } from './Sheet';
import { useStore } from './store';
import { RACKS, RACK_SPRITE } from './Pantry';
import { ASPECT, EMPTY, LEVEL, SHADOW, UNIT, VAR, VAR_ASPECT } from './fridgeArt';
import { BACKS, BACK_SHADE } from './fridgeFronts';
import { BrownTile } from './ProductTile';
import { DRINK_CATS, products, type Place } from '../data/foods';
import { NAME_ASPECT, NAME_TILE } from '../data/productTiles';
import NP_ASPECT from '../data/npAspect.json';
import { Tap, toast } from './motion';
import { Icon } from './Icon';
import { router } from 'expo-router';
import { dayKey, recipes } from '../data';
import { FridgeItem, guessKey, haveOf, INGREDIENTS, needsOf } from '../data/pantry';
import { Dish } from './Cover';

// The open fridge from the "Розробити холодильник" thread, with a pantry rack pressed to each side.
// The fridge and racks are photos cut out of their studio background, so they stand right on the app
// background; every product is its own cut-out layer standing in a slot. Tap a product to see how much
// is left (and its calories with Buzzcook+), remove it or swap it; tap an empty spot to put one there.
// A new user starts with an empty fridge (2026-12-05 review: a stranger's 46 products confused people);
// the example set is one tap away while it's empty. Kept on the phone between launches.

const W = 880;
const H = 1168;
const KEY = 'buzzcook-fridge-stage-v2';
const DAY = 864e5;
const OK = '#4FC27A';
const LOW = '#F2C14E';
const NONE = '#EF5B52';
const SPOIL = '#FF8A3D';
const ink = '#111111';

const SPRITE: Record<string, number> = {
  apples: require("../../assets/fridge/sp/apples.webp"),
  avocado: require("../../assets/fridge/sp/avocado.webp"),
  bananas: require("../../assets/fridge/sp/bananas.webp"),
  beets: require("../../assets/fridge/sp/beets.webp"),
  berries: require("../../assets/fridge/sp/berries.webp"),
  broccoli: require("../../assets/fridge/sp/broccoli.webp"),
  butter: require("../../assets/fridge/sp/butter.webp"),
  cabbage: require("../../assets/fridge/sp/cabbage.webp"),
  carrot: require("../../assets/fridge/sp/carrot.webp"),
  cheese: require("../../assets/fridge/sp/cheese.webp"),
  chicken: require("../../assets/fridge/sp/chicken.webp"),
  cucumber: require("../../assets/fridge/sp/cucumber.webp"),
  dill: require("../../assets/fridge/sp/dill.webp"),
  eggs: require("../../assets/fridge/sp/eggs.webp"),
  fish: require("../../assets/fridge/sp/fish.webp"),
  garlic: require("../../assets/fridge/sp/garlic.webp"),
  greenonion: require("../../assets/fridge/sp/greenonion.webp"),
  ham: require("../../assets/fridge/sp/ham.webp"),
  hotdogs: require("../../assets/fridge/sp/hotdogs.webp"),
  icecream: require("../../assets/fridge/sp/icecream.webp"),
  icetray: require("../../assets/fridge/sp/icetray.webp"),
  juice: require("../../assets/fridge/sp/juice.webp"),
  kefir: require("../../assets/fridge/sp/kefir.webp"),
  ketchup: require("../../assets/fridge/sp/ketchup.webp"),
  lemon: require("../../assets/fridge/sp/lemon.webp"),
  mayo: require("../../assets/fridge/sp/mayo.webp"),
  milk: require("../../assets/fridge/sp/milk.webp"),
  mince: require("../../assets/fridge/sp/mince.webp"),
  mushrooms: require("../../assets/fridge/sp/mushrooms.webp"),
  mustard: require("../../assets/fridge/sp/mustard.webp"),
  oil: require("../../assets/fridge/sp/oil.webp"),
  onion: require("../../assets/fridge/sp/onion.webp"),
  peas: require("../../assets/fridge/sp/peas.webp"),
  pelmeni: require("../../assets/fridge/sp/pelmeni.webp"),
  pepper: require("../../assets/fridge/sp/pepper.webp"),
  potato: require("../../assets/fridge/sp/potato.webp"),
  sausage: require("../../assets/fridge/sp/sausage.webp"),
  sourcream: require("../../assets/fridge/sp/sourcream.webp"),
  tomato: require("../../assets/fridge/sp/tomato.webp"),
  tvorog: require("../../assets/fridge/sp/tvorog.webp"),
  varenyky: require("../../assets/fridge/sp/varenyky.webp"),
  water: require("../../assets/fridge/sp/water.webp"),
  yogurt: require("../../assets/fridge/sp/yogurt.webp"),
  ...RACK_SPRITE,
};


// Products as they stand in the fridge photo (cut from it, with the photo's own light and shadows),
// and the same spot photographed with fewer pieces: onions 1-3, potatoes 1-5, carrots 1-4, tomatoes 1-3,
// eggs, milk level. Each picture is exactly its slot, so it drops straight in.
const IN: Record<string, number> = {
  ...SPRITE,
  milk: require('../../assets/fridge/in/milk.webp'),
  berries: require('../../assets/fridge/in/berries.webp'),
  butter: require('../../assets/fridge/in/butter.webp'),
  carrot: require('../../assets/fridge/in/carrot.webp'),
  cheese: require('../../assets/fridge/in/cheese.webp'),
  chicken: require('../../assets/fridge/in/chicken.webp'),
  cucumber: require('../../assets/fridge/in/cucumber.webp'),
  dill: require('../../assets/fridge/in/dill.webp'),
  eggs: require('../../assets/fridge/in/eggs.webp'),
  fish: require('../../assets/fridge/in/fish.webp'),
  icecream: require('../../assets/fridge/in/icecream.webp'),
  lemon: require('../../assets/fridge/in/lemon.webp'),
  mustard: require('../../assets/fridge/in/mustard.webp'),
  oil: require('../../assets/fridge/in/oil.webp'),
  onion: require('../../assets/fridge/in/onion.webp'),
  peas: require('../../assets/fridge/in/peas.webp'),
  potato: require('../../assets/fridge/in/potato.webp'),
  tomato: require('../../assets/fridge/in/tomato.webp'),
  varenyky: require('../../assets/fridge/in/varenyky.webp'),
};
const FV: Record<string, number> = {
  carrot_1: require('../../assets/fridge/fv/carrot_1.webp'),
  carrot_2: require('../../assets/fridge/fv/carrot_2.webp'),
  carrot_3: require('../../assets/fridge/fv/carrot_3.webp'),
  eggs_2: require('../../assets/fridge/fv/eggs_2.webp'),
  eggs_4: require('../../assets/fridge/fv/eggs_4.webp'),
  milk_1: require('../../assets/fridge/fv/milk_1.webp'),
  butter_2: require('../../assets/fridge/fv/butter_2.webp'),
  butter_3: require('../../assets/fridge/fv/butter_3.webp'),
  cheese_2: require('../../assets/fridge/fv/cheese_2.webp'),
  cheese_3: require('../../assets/fridge/fv/cheese_3.webp'),
  chicken_2: require('../../assets/fridge/fv/chicken_2.webp'),
  chicken_1: require('../../assets/fridge/fv/chicken_1.webp'),
  cucumber_1: require('../../assets/fridge/fv/cucumber_1.webp'),
  dill_2: require('../../assets/fridge/fv/dill_2.webp'),
  lemon_2: require('../../assets/fridge/fv/lemon_2.webp'),
  oil_2: require('../../assets/fridge/fv/oil_2.webp'),
  oil_3: require('../../assets/fridge/fv/oil_3.webp'),
  mustard_2: require('../../assets/fridge/fv/mustard_2.webp'),
  milk_2: require('../../assets/fridge/fv/milk_2.webp'),
  milk_3: require('../../assets/fridge/fv/milk_3.webp'),
  onion_1: require('../../assets/fridge/fv/onion_1.webp'),
  onion_2: require('../../assets/fridge/fv/onion_2.webp'),
  potato_1: require('../../assets/fridge/fv/potato_1.webp'),
  potato_2: require('../../assets/fridge/fv/potato_2.webp'),
  potato_3: require('../../assets/fridge/fv/potato_3.webp'),
  potato_4: require('../../assets/fridge/fv/potato_4.webp'),
  tomato_1: require('../../assets/fridge/fv/tomato_1.webp'),
  tomato_2: require('../../assets/fridge/fv/tomato_2.webp'),
};

// Clean cut-outs for everywhere outside the fridge picture (the spoil-soon strip, the product card,
// the picker): no fridge-shelf background around them and no wooden board under the rack products.
const ICON: Record<string, number> = {
  ...SPRITE,
  apples: require('../../assets/fridge/ic/apples.webp'),
  apples_r: require('../../assets/fridge/ic/apples_r.webp'),
  avocado: require('../../assets/fridge/ic/avocado.webp'),
  baguette: require('../../assets/fridge/ic/baguette.webp'),
  bananas: require('../../assets/fridge/ic/bananas.webp'),
  beets: require('../../assets/fridge/ic/beets.webp'),
  berries: require('../../assets/fridge/ic/berries.webp'),
  broccoli: require('../../assets/fridge/ic/broccoli.webp'),
  butter: require('../../assets/fridge/ic/butter.webp'),
  cabbage: require('../../assets/fridge/ic/cabbage.webp'),
  carrot: require('../../assets/fridge/ic/carrot.webp'),
  cheese: require('../../assets/fridge/ic/cheese.webp'),
  chicken: require('../../assets/fridge/ic/chicken.webp'),
  cucumber: require('../../assets/fridge/ic/cucumber.webp'),
  dill: require('../../assets/fridge/ic/dill.webp'),
  eggs: require('../../assets/fridge/ic/eggs.webp'),
  fish: require('../../assets/fridge/ic/fish.webp'),
  garlic: require('../../assets/fridge/ic/garlic.webp'),
  garlic_r: require('../../assets/fridge/ic/garlic_r.webp'),
  greenonion: require('../../assets/fridge/ic/greenonion.webp'),
  ham: require('../../assets/fridge/ic/ham.webp'),
  hotdogs: require('../../assets/fridge/ic/hotdogs.webp'),
  icecream: require('../../assets/fridge/ic/icecream.webp'),
  icetray: require('../../assets/fridge/ic/icetray.webp'),
  juice: require('../../assets/fridge/ic/juice.webp'),
  kefir: require('../../assets/fridge/ic/kefir.webp'),
  ketchup: require('../../assets/fridge/ic/ketchup.webp'),
  lemon: require('../../assets/fridge/ic/lemon.webp'),
  mayo: require('../../assets/fridge/ic/mayo.webp'),
  milk: require('../../assets/fridge/ic/milk.webp'),
  mince: require('../../assets/fridge/ic/mince.webp'),
  mushrooms: require('../../assets/fridge/ic/mushrooms.webp'),
  mustard: require('../../assets/fridge/ic/mustard.webp'),
  oil: require('../../assets/fridge/ic/oil.webp'),
  onion: require('../../assets/fridge/ic/onion.webp'),
  onion_r: require('../../assets/fridge/ic/onion_r.webp'),
  peas: require('../../assets/fridge/ic/peas.webp'),
  pelmeni: require('../../assets/fridge/ic/pelmeni.webp'),
  pepper: require('../../assets/fridge/ic/pepper.webp'),
  potato: require('../../assets/fridge/ic/potato.webp'),
  potato_r: require('../../assets/fridge/ic/potato_r.webp'),
  sausage: require('../../assets/fridge/ic/sausage.webp'),
  sourcream: require('../../assets/fridge/ic/sourcream.webp'),
  sunoil: require('../../assets/fridge/ic/sunoil.webp'),
  tomato: require('../../assets/fridge/ic/tomato.webp'),
  tvorog: require('../../assets/fridge/ic/tvorog.webp'),
  varenyky: require('../../assets/fridge/ic/varenyky.webp'),
  water: require('../../assets/fridge/ic/water.webp'),
  yogurt: require('../../assets/fridge/ic/yogurt.webp'),
};

type Box = [number, number, number, number];
const SLOTS: Record<string, Box> = {
  eggs: [141, 211, 176, 98], milk: [331, 157, 72, 151], butter: [411, 248, 133, 56], cheese: [129, 356, 90, 81], chicken: [219, 371, 158, 68],
  sourcream: [383, 351, 76, 86], yogurt: [467, 376, 50, 61], tomato: [129, 463, 128, 88], cucumber: [253, 493, 128, 58], dill: [369, 453, 150, 98],
  lemon: [483, 493, 64, 58], carrot: [136, 581, 145, 90], onion: [279, 581, 134, 88], potato: [401, 569, 138, 100], oil: [585, 297, 62, 192],
  mustard: [637, 414, 60, 77], kefir: [706, 337, 55, 160], peas: [133, 753, 132, 116], varenyky: [271, 753, 140, 116], berries: [416, 768, 123, 101],
  fish: [129, 904, 186, 103], icecream: [319, 901, 94, 110], door1: [600, 150, 150, 80], door2: [600, 530, 150, 95],
};
const ICETRAY: Box = [423, 909, 114, 96];

// Three fridges to choose from. The other two are built from the same photo (see assets/fridge),
// so every product slot is the classic one moved to where that shelf now is.
export type Model = 'classic' | 'french' | 'side';
// body: where the fridge itself starts and ends across the photo, so the racks can stand right against it.
type Spec = { img: number; W: number; H: number; slots: Record<string, Box>; ice?: Box; freezer: (slot: string) => boolean; body: [number, number] };
const move = (b: Box, dx: number, sx = 1, dy = 0): Box => [dx + b[0] * sx, b[1] + dy, b[2] * sx, b[3]];
const mirrorDoor = (b: Box): Box => [880 - b[0] - b[2], b[1], b[2], b[3]];
const frenchSlots: Record<string, Box> = Object.fromEntries(Object.entries(SLOTS).map(([k, b]) => [k, move(b, 228)]));
frenchSlots.door3 = mirrorDoor(SLOTS.door1);
frenchSlots.door4 = mirrorDoor(SLOTS.door2);
// Side by side: both halves are the body squeezed to 62%; the freezer half (left) gets the freezer
// products on its shelves, the fridge half (right) the rest.
const SX = 0.62;
const sideSlots: Record<string, Box> = {};
for (const [k, b] of Object.entries(SLOTS)) {
  if (k.startsWith('door')) sideSlots[k] = [b[0] - 572 + 918, b[1], b[2], b[3]];
  else if (b[1] > 720) sideSlots[k] = move(b, 299 - 66 * SX, SX, b[1] < 850 ? -562 : -569);
  else sideSlots[k] = move(b, 606 - 66 * SX, SX);
}
sideSlots.door3 = mirrorDoor(SLOTS.door1);
sideSlots.door4 = mirrorDoor(SLOTS.door2);
const MODELS: Record<Model, Spec> = {
  classic: { img: require('../../assets/fridge/empty.webp'), W, H, slots: SLOTS, ice: ICETRAY, freezer: (s) => SLOTS[s][1] > 720, body: [78, 841] },
  french: { img: require('../../assets/fridge/french.webp'), W: 1108, H, slots: frenchSlots, ice: move(ICETRAY, 228), freezer: (s) => frenchSlots[s][1] > 720, body: [38, 1069] },
  side: { img: require('../../assets/fridge/side.webp'), W: 1226, H, slots: sideSlots, freezer: (s) => sideSlots[s][0] + sideSlots[s][2] / 2 < 606, body: [38, 1187] },
};
export const MODEL_NAMES: [Model, string, string][] = [
  ['classic', 'Звичайний', 'холодильник зверху, морозилка знизу'],
  ['french', 'Двостулковий', 'дві дверцята, внизу висувні шухляди морозилки'],
  ['side', 'Двокамерний', 'зліва вся морозилка, справа холодильник'],
];
export const MODEL_IMG: Record<Model, number> = { classic: MODELS.classic.img, french: MODELS.french.img, side: MODELS.side.img };
const inFreezer = (spec: Spec, slot: string) => !!spec.slots[slot] && spec.freezer(slot);

// n name, s where it usually lives, q/u/step the usual pack, d typical shelf life in days,
// kcal per 100 g (100 ml), g grams in one piece / bunch / litre, to show amounts in grams.
type Cat = { n: string; s: string; q: number | null; u: string; step: number; d: number; kcal: number; g?: number };
const SHELF = 'полиці';
const CAT: Record<string, Cat> = {
  eggs: { n: 'яйця', s: 'молочне й яйця', q: 10, u: 'шт', step: 1, d: 18, kcal: 155, g: 55 },
  milk: { n: 'молоко', s: 'молочне й яйця', q: 1, u: 'л', step: 0.5, d: 5, kcal: 52, g: 1030 },
  butter: { n: 'вершкове масло', s: 'молочне й яйця', q: 180, u: 'г', step: 20, d: 20, kcal: 717 },
  cheese: { n: 'твердий сир', s: 'молочне й яйця', q: 250, u: 'г', step: 50, d: 12, kcal: 356 },
  chicken: { n: 'куряче філе', s: 'м’ясо й риба', q: 600, u: 'г', step: 100, d: 2, kcal: 110 },
  sourcream: { n: 'сметана', s: 'молочне й яйця', q: 300, u: 'г', step: 50, d: 5, kcal: 158 },
  yogurt: { n: 'грецький йогурт', s: 'молочне й яйця', q: 2, u: 'шт', step: 1, d: 6, kcal: 97, g: 140 },
  tomato: { n: 'помідори', s: 'овочі й фрукти', q: 3, u: 'шт', step: 1, d: 5, kcal: 18, g: 120 },
  cucumber: { n: 'огірки', s: 'овочі й фрукти', q: 2, u: 'шт', step: 1, d: 5, kcal: 15, g: 120 },
  dill: { n: 'кріп', s: 'зелень, соуси, спеції', q: 1, u: 'пучок', step: 1, d: 4, kcal: 43, g: 50 },
  lemon: { n: 'лимон', s: 'овочі й фрукти', q: 1, u: 'шт', step: 0.5, d: 14, kcal: 29, g: 120 },
  carrot: { n: 'морква', s: 'овочі й фрукти', q: 500, u: 'г', step: 100, d: 21, kcal: 41 },
  onion: { n: 'цибуля', s: 'овочі й фрукти', q: 4, u: 'шт', step: 1, d: 30, kcal: 40, g: 80 },
  potato: { n: 'картопля', s: 'овочі й фрукти', q: 1.5, u: 'кг', step: 0.5, d: 30, kcal: 77 },
  oil: { n: 'соняшникова олія', s: 'зелень, соуси, спеції', q: 1, u: 'л', step: 0.25, d: 180, kcal: 884, g: 920 },
  mustard: { n: 'гірчиця', s: 'зелень, соуси, спеції', q: null, u: '', step: 0, d: 60, kcal: 66 },
  kefir: { n: 'кефір', s: 'молочне й яйця', q: 900, u: 'мл', step: 100, d: 5, kcal: 51 },
  peas: { n: 'зелений горошок', s: 'морозилка', q: 400, u: 'г', step: 100, d: 240, kcal: 81 },
  varenyky: { n: 'вареники з картоплею', s: 'морозилка', q: 12, u: 'шт', step: 2, d: 60, kcal: 200, g: 30 },
  berries: { n: 'ягідна суміш', s: 'морозилка', q: 300, u: 'г', step: 100, d: 240, kcal: 50 },
  fish: { n: 'філе хека', s: 'морозилка', q: 500, u: 'г', step: 100, d: 90, kcal: 86 },
  icecream: { n: 'пломбір', s: 'морозилка', q: 1, u: 'шт', step: 1, d: 120, kcal: 230, g: 80 },
  sausage: { n: 'варена ковбаса', s: 'м’ясо й риба', q: 500, u: 'г', step: 100, d: 7, kcal: 257 },
  hotdogs: { n: 'сосиски', s: 'м’ясо й риба', q: 6, u: 'шт', step: 1, d: 10, kcal: 266, g: 50 },
  tvorog: { n: 'кисломолочний сир', s: 'молочне й яйця', q: 400, u: 'г', step: 100, d: 5, kcal: 121 },
  apples: { n: 'яблука', s: 'овочі й фрукти', q: 4, u: 'шт', step: 1, d: 21, kcal: 52, g: 180 },
  bananas: { n: 'банани', s: 'овочі й фрукти', q: 5, u: 'шт', step: 1, d: 5, kcal: 89, g: 120 },
  beets: { n: 'буряк', s: 'овочі й фрукти', q: 3, u: 'шт', step: 1, d: 30, kcal: 43, g: 200 },
  cabbage: { n: 'капуста', s: 'овочі й фрукти', q: 1, u: 'шт', step: 1, d: 30, kcal: 25, g: 1500 },
  pepper: { n: 'болгарський перець', s: 'овочі й фрукти', q: 2, u: 'шт', step: 1, d: 7, kcal: 26, g: 150 },
  garlic: { n: 'часник', s: 'зелень, соуси, спеції', q: 1, u: 'головка', step: 1, d: 60, kcal: 149, g: 50 },
  mushrooms: { n: 'печериці', s: 'овочі й фрукти', q: 300, u: 'г', step: 100, d: 4, kcal: 22 },
  mayo: { n: 'майонез', s: 'зелень, соуси, спеції', q: 300, u: 'г', step: 50, d: 30, kcal: 680 },
  ketchup: { n: 'кетчуп', s: 'зелень, соуси, спеції', q: 350, u: 'г', step: 50, d: 60, kcal: 100 },
  mince: { n: 'фарш', s: 'м’ясо й риба', q: 500, u: 'г', step: 100, d: 2, kcal: 263 },
  ham: { n: 'шинка', s: 'м’ясо й риба', q: 200, u: 'г', step: 50, d: 5, kcal: 145 },
  juice: { n: 'апельсиновий сік', s: 'інше', q: 1, u: 'л', step: 0.5, d: 7, kcal: 45, g: 1000 },
  pelmeni: { n: 'пельмені', s: 'морозилка', q: 800, u: 'г', step: 100, d: 90, kcal: 275 },
  avocado: { n: 'авокадо', s: 'овочі й фрукти', q: 2, u: 'шт', step: 1, d: 4, kcal: 160, g: 200 },
  broccoli: { n: 'броколі', s: 'овочі й фрукти', q: 400, u: 'г', step: 100, d: 6, kcal: 34 },
  greenonion: { n: 'зелена цибуля', s: 'зелень, соуси, спеції', q: 1, u: 'пучок', step: 1, d: 5, kcal: 32, g: 50 },
  water: { n: 'вода', s: 'інше', q: 1.5, u: 'л', step: 0.5, d: 180, kcal: 0, g: 1000 },
  // On the racks.
  pasta: { n: 'макарони пене', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 350 },
  rice: { n: 'рис', s: SHELF, q: 900, u: 'г', step: 100, d: 365, kcal: 344 },
  buckwheat: { n: 'гречка', s: SHELF, q: 900, u: 'г', step: 100, d: 365, kcal: 330 },
  oats: { n: 'вівсяні пластівці', s: SHELF, q: 500, u: 'г', step: 100, d: 180, kcal: 366 },
  lentils: { n: 'червона сочевиця', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 330 },
  flour: { n: 'борошно', s: SHELF, q: 1000, u: 'г', step: 100, d: 180, kcal: 364 },
  ryebread: { n: 'житній хліб', s: SHELF, q: 1, u: 'шт', step: 0.5, d: 5, kcal: 210, g: 700 },
  baguette: { n: 'багет', s: SHELF, q: 1, u: 'шт', step: 0.5, d: 2, kcal: 262, g: 250 },
  spaghetti: { n: 'спагеті', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 350 },
  rice_brown: { n: 'бурий рис', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 362 },
  basmati: { n: 'рис басматі', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 349 },
  rice_sushi: { n: 'рис для суші', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 358 },
  rice_wild: { n: 'дикий рис', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 357 },
  oats_quick: { n: 'вівсянка швидка', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 375 },
  millet: { n: 'пшоно', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 378 },
  bulgur: { n: 'булгур', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 342 },
  couscous: { n: 'кускус', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 376 },
  quinoa: { n: 'кіноа', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 368 },
  semolina: { n: 'манка', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 360 },
  pearl_barley: { n: 'перловка', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 352 },
  barley_grits: { n: 'ячна крупа', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 324 },
  corn_grits: { n: 'кукурудзяна крупа', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 362 },
  wheat_grits: { n: 'пшенична крупа', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 329 },
  lentils_green: { n: 'зелена сочевиця', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 352 },
  chickpeas: { n: 'нут', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 378 },
  beans_white: { n: 'біла квасоля', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 333 },
  beans_red: { n: 'червона квасоля', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 333 },
  split_peas: { n: 'горох колотий', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 341 },
  mung: { n: 'маш', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 347 },
  penne_whole: { n: 'цільнозернові макарони', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 348 },
  fettuccine: { n: 'фетучіні', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 371 },
  egg_noodles: { n: 'яєчна локшина', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 384 },
  rice_noodles: { n: 'рисова локшина', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 364 },
  udon: { n: 'локшина удон', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 340 },
  soba: { n: 'локшина соба', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 335 },
  lasagna: { n: 'листи для лазаньї', s: SHELF, q: 500, u: 'г', step: 100, d: 365, kcal: 371 },
  potato_r: { n: 'картопля в кошику', s: SHELF, q: 2, u: 'кг', step: 0.5, d: 30, kcal: 77 },
  onion_r: { n: 'цибуля в кошику', s: SHELF, q: 6, u: 'шт', step: 1, d: 30, kcal: 40, g: 80 },
  garlic_r: { n: 'часник', s: SHELF, q: 2, u: 'головка', step: 1, d: 60, kcal: 149, g: 50 },
  coffee: { n: 'кава в зернах', s: SHELF, q: 250, u: 'г', step: 50, d: 180, kcal: 2 },
  tea: { n: 'чорний чай', s: SHELF, q: 100, u: 'г', step: 25, d: 365, kcal: 1 },
  honey: { n: 'мед', s: SHELF, q: 400, u: 'г', step: 50, d: 365, kcal: 304 },
  sugar: { n: 'цукор', s: SHELF, q: 1000, u: 'г', step: 100, d: 730, kcal: 398 },
  spices: { n: 'спеції', s: SHELF, q: 4, u: 'шт', step: 1, d: 365, kcal: 280, g: 40 },
  salt: { n: 'сіль', s: SHELF, q: 1000, u: 'г', step: 100, d: 1000, kcal: 0 },
  cookies: { n: 'печиво', s: SHELF, q: 300, u: 'г', step: 50, d: 60, kcal: 450 },
  chocolate: { n: 'чорний шоколад', s: SHELF, q: 2, u: 'шт', step: 0.25, d: 180, kcal: 540, g: 90 },
  walnuts: { n: 'волоські горіхи', s: SHELF, q: 200, u: 'г', step: 50, d: 90, kcal: 654 },
  cans: { n: 'консерви', s: SHELF, q: 3, u: 'шт', step: 1, d: 730, kcal: 200, g: 240 },
  sunoil: { n: 'нерафінована олія', s: SHELF, q: 1, u: 'л', step: 0.25, d: 180, kcal: 884, g: 920 },
  apples_r: { n: 'яблука в кошику', s: SHELF, q: 6, u: 'шт', step: 1, d: 21, kcal: 52, g: 180 },
};
// The whole product base (foodbase.ts) can go into the fridge too: every product that has a picture gets
// a catalog line keyed "p:<id>", with its usual portion, shelf life and calories, unless the fridge
// already has it under its own name.
const BASE_ASPECT: Record<string, number> = {};
{
  const have = new Set(Object.values(CAT).map((c) => c.n));
  const SEC: Record<Place, string> = { fridge: '', freezer: 'морозилка', shelf: SHELF };
  for (const p of products) {
    const src = NAME_TILE[p.name];
    if (!src || have.has(p.name)) continue;
    have.add(p.name);
    const key = `p:${p.id}`;
    // Drinks (alcohol too) are counted in millilitres.
    CAT[key] = { n: p.name, s: SEC[p.place] || p.cat, q: p.portion, u: DRINK_CATS.has(p.cat) ? 'мл' : 'г', step: p.portion >= 100 ? 50 : 10, d: p.days, kcal: p.kcal };
    ICON[key] = src;
    BASE_ASPECT[key] = NAME_ASPECT[p.name] ?? 1;
  }
}
// Products that have no spot of their own in the fridge photo: shot one by one in the same light,
// with a version that has fewer pieces / half left (np/<key>_2, _1). NP_W is how wide the full one stands, in photo px.
const NP: Record<string, number> = {
  apples: require('../../assets/fridge/np/apples.webp'),
  apples_1: require('../../assets/fridge/np/apples_1.webp'),
  apples_2: require('../../assets/fridge/np/apples_2.webp'),
  avocado: require('../../assets/fridge/np/avocado.webp'),
  avocado_1: require('../../assets/fridge/np/avocado_1.webp'),
  avocado_2: require('../../assets/fridge/np/avocado_2.webp'),
  bananas: require('../../assets/fridge/np/bananas.webp'),
  bananas_1: require('../../assets/fridge/np/bananas_1.webp'),
  bananas_2: require('../../assets/fridge/np/bananas_2.webp'),
  beets: require('../../assets/fridge/np/beets.webp'),
  beets_1: require('../../assets/fridge/np/beets_1.webp'),
  beets_2: require('../../assets/fridge/np/beets_2.webp'),
  broccoli: require('../../assets/fridge/np/broccoli.webp'),
  broccoli_2: require('../../assets/fridge/np/broccoli_2.webp'),
  cabbage: require('../../assets/fridge/np/cabbage.webp'),
  cabbage_2: require('../../assets/fridge/np/cabbage_2.webp'),
  garlic: require('../../assets/fridge/np/garlic.webp'),
  garlic_1: require('../../assets/fridge/np/garlic_1.webp'),
  greenonion: require('../../assets/fridge/np/greenonion.webp'),
  greenonion_2: require('../../assets/fridge/np/greenonion_2.webp'),
  ham: require('../../assets/fridge/np/ham.webp'),
  ham_2: require('../../assets/fridge/np/ham_2.webp'),
  hotdogs: require('../../assets/fridge/np/hotdogs.webp'),
  hotdogs_2: require('../../assets/fridge/np/hotdogs_2.webp'),
  juice: require('../../assets/fridge/np/juice.webp'),
  kefir: require('../../assets/fridge/np/kefir.webp'),
  ketchup: require('../../assets/fridge/np/ketchup.webp'),
  mayo: require('../../assets/fridge/np/mayo.webp'),
  mayo_2: require('../../assets/fridge/np/mayo_2.webp'),
  mince: require('../../assets/fridge/np/mince.webp'),
  mince_2: require('../../assets/fridge/np/mince_2.webp'),
  mushrooms: require('../../assets/fridge/np/mushrooms.webp'),
  mushrooms_2: require('../../assets/fridge/np/mushrooms_2.webp'),
  pelmeni: require('../../assets/fridge/np/pelmeni.webp'),
  pelmeni_2: require('../../assets/fridge/np/pelmeni_2.webp'),
  pepper: require('../../assets/fridge/np/pepper.webp'),
  pepper_1: require('../../assets/fridge/np/pepper_1.webp'),
  pepper_2: require('../../assets/fridge/np/pepper_2.webp'),
  sausage: require('../../assets/fridge/np/sausage.webp'),
  sausage_2: require('../../assets/fridge/np/sausage_2.webp'),
  sourcream: require('../../assets/fridge/np/sourcream.webp'),
  tvorog: require('../../assets/fridge/np/tvorog.webp'),
  water: require('../../assets/fridge/np/water.webp'),
  water_2: require('../../assets/fridge/np/water_2.webp'),
  yogurt: require('../../assets/fridge/np/yogurt.webp'),
  yogurt_1: require('../../assets/fridge/np/yogurt_1.webp'),
};
const NP_W: Record<string, number> = {
  apples: 150, avocado: 140, bananas: 170, beets: 150, broccoli: 115, cabbage: 150, garlic: 120, greenonion: 185, ham: 160,
  hotdogs: 170, juice: 66, kefir: 58, ketchup: 54, mayo: 76, mince: 170, mushrooms: 160, pelmeni: 150, pepper: 165, sausage: 185,
  sourcream: 84, tvorog: 115, water: 62, yogurt: 112,
};
// Natural size of the catalog cut-outs, to scale them into someone else's slot.
const SIZE: Record<string, [number, number]> = {
  sausage: [170, 150], hotdogs: [175, 149], tvorog: [161, 166], apples: [165, 172], bananas: [176, 183], beets: [164, 180], cabbage: [158, 171],
  pepper: [169, 188], garlic: [131, 154], mushrooms: [176, 160], mayo: [101, 223], ketchup: [98, 219], mince: [175, 155], ham: [175, 159],
  juice: [106, 230], pelmeni: [174, 197], avocado: [158, 146], broccoli: [166, 192], greenonion: [171, 227], water: [85, 233],
};
const rackBox = (key: string) => RACKS.L.slots[`L:${key}`] ?? RACKS.R.slots[`R:${key}`];
const sizeOf = (key: string): [number, number] => {
  if (NP_W[key]) return [NP_W[key], NP_W[key] / ((NP_ASPECT as Record<string, number>)[key] ?? 1)];
  const b = SLOTS[key] ?? rackBox(key);
  return SIZE[key] ?? (b ? [b[2], b[3]] : [150, 150]);
};

type St = 'ok' | 'low' | 'none';
type Item = { id: number; slot: string; key: string; st: St; q: number | null; exp: number; manual?: boolean };
const COLOR: Record<St, string> = { ok: OK, low: LOW, none: NONE };
const ST: Record<St, string> = { ok: 'є', low: 'мало', none: 'немає' };

// [slot, status, amount, days left]; the slot names the product that stands there.
const START: [string, St, number | null, number][] = [
  ['eggs', 'ok', 10, 18], ['milk', 'ok', 0.75, 3], ['butter', 'ok', 180, 20], ['cheese', 'ok', 120, 12], ['chicken', 'ok', 400, 1],
  ['sourcream', 'low', 80, 4], ['yogurt', 'ok', 2, 6], ['tomato', 'ok', 2, 2], ['cucumber', 'ok', 1, 5], ['dill', 'low', 1, 3],
  ['lemon', 'ok', 0.5, 7], ['carrot', 'ok', 375, 21], ['onion', 'ok', 2, 30], ['potato', 'ok', 1, 30], ['oil', 'ok', 0.5, 180],
  ['mustard', 'ok', null, 60], ['kefir', 'ok', 900, 5], ['peas', 'ok', 400, 240], ['varenyky', 'low', 6, 60], ['berries', 'ok', 300, 240],
  ['fish', 'ok', 500, 90], ['icecream', 'ok', 1, 120],
  ['L:pasta', 'ok', 500, 300], ['L:rice', 'low', 200, 300], ['L:buckwheat', 'ok', 900, 300], ['L:oats', 'ok', 400, 150], ['L:lentils', 'ok', 500, 300],
  ['L:flour', 'low', 200, 120], ['L:ryebread', 'ok', 1, 3], ['L:baguette', 'ok', 0.5, 1], ['L:spaghetti', 'ok', 500, 300], ['L:potato_r', 'ok', 2, 25],
  ['L:onion_r', 'ok', 6, 28], ['L:garlic_r', 'ok', 2, 50],
  ['R:coffee', 'low', 50, 120], ['R:tea', 'ok', 100, 300], ['R:honey', 'ok', 400, 300], ['R:sugar', 'ok', 1000, 600], ['R:spices', 'ok', 4, 300],
  ['R:salt', 'ok', 1000, 900], ['R:cookies', 'ok', 300, 40], ['R:chocolate', 'ok', 2, 150], ['R:walnuts', 'ok', 200, 80], ['R:cans', 'ok', 3, 600],
  ['R:sunoil', 'ok', 1, 150], ['R:apples_r', 'ok', 6, 14],
];
const today = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const keyOf = (slot: string) => (slot[1] === ':' ? slot.slice(2) : slot);
const startItems = (): Item[] => START.map(([slot, st, q, d], i) => ({ id: i + 1, slot, key: keyOf(slot), st, q, exp: today() + d * DAY }));

const daysLeft = (it: Item) => Math.round((it.exp - today()) / DAY);
const soon = (it: Item) => it.st !== 'none' && daysLeft(it) <= 2;
const expText = (it: Item) => {
  const d = daysLeft(it);
  return d < 0 ? 'прострочено' : d === 0 ? 'сьогодні останній день' : d === 1 ? 'до завтра' : d <= 4 ? `ще ${d} дні` : d >= 60 ? `ще ~${Math.round(d / 30)} міс.` : `ще ${d} дн.`;
};
const num = (x: number) => String(Math.round(x * 100) / 100).replace('.', ',');
const fmt = (it: Item) => (it.q == null ? 'є' : `${num(it.q)} ${CAT[it.key].u}`);
// The amount in grams (millilitres for drinks), or null when there is no amount to count.
const gramsOf = (it: Item) => {
  const c = CAT[it.key];
  if (it.q == null) return null;
  if (c.u === 'г' || c.u === 'мл') return it.q;
  if (c.u === 'кг') return it.q * 1000;
  return c.g ? it.q * c.g : null;
};
// A shelf product as the shopping list and the recipes count it: the catalog ingredient it is and
// how much of it, in that ingredient's unit. Null when the catalog has no such ingredient.
const PANTRY: Record<string, string | undefined> = {};
const pantryKey = (key: string) => (key in PANTRY ? PANTRY[key] : (PANTRY[key] = guessKey(CAT[key].n)));
function asPantry(it: Item): FridgeItem | null {
  const key = pantryKey(it.key);
  const ing = key ? INGREDIENTS[key] : undefined;
  if (!key || !ing || it.st === 'none') return null;
  const base = { id: `stage:${it.id}`, key, name: ing.name, expires: dayKey(new Date(it.exp)) };
  if (ing.unit === 'є') return { ...base, qty: 1, unit: 'є' };
  const c = CAT[it.key];
  const grams = gramsOf(it);
  const qty = ing.unit === 'шт' ? (c.u === 'шт' ? it.q : grams != null && ing.g ? grams / ing.g : null) : grams;
  return qty != null && qty > 0 ? { ...base, qty, unit: ing.unit } : null;
}

const buzz = () => Haptics.selectionAsync().catch(() => {});

// Which picture a slot belongs to: a rack ("L:..", "R:..") or the fridge.
type Unit = 'L' | 'F' | 'R';
const unitOf = (slot: string): Unit => (slot.startsWith('L:') ? 'L' : slot.startsWith('R:') ? 'R' : 'F');
const PLACES = ['холодильник', 'морозилка', 'полиця'];
const PLACE_NAME: Record<string, string> = { холодильник: 'Холодильник', морозилка: 'Морозилка', полиця: 'Полиці' };
const placeOf = (spec: Spec, slot: string) => (unitOf(slot) !== 'F' ? 'полиця' : inFreezer(spec, slot) ? 'морозилка' : 'холодильник');

// Where a product stands on its picture: its own slot fits exactly, anything else is scaled in, standing on the shelf.
function boxOf(slots: Record<string, Box>, it: Item): Box {
  const r = slots[it.slot];
  const own = it.key === keyOf(it.slot);
  if (own && (unitOf(it.slot) !== 'F' || r[2] === SLOTS[it.slot]?.[2])) return r;
  const [cw, ch] = sizeOf(it.key);
  const s = Math.min((r[2] * 1.1) / cw, (r[3] * 1.15) / ch);
  const w = cw * s;
  const h = ch * s;
  return [r[0] + r[2] / 2 - w / 2, r[1] + r[3] - h, w, h];
}

// How a product stands on its shelf: the clean studio cut-out with a soft shadow under it, and
// showing how much is left. Jars and clear bottles are filled up to the amount left (the empty
// jar shows above it); countable things (tomatoes, eggs, apples...) are drawn one per piece;
// closed packs stay as they are. A product that ran out is not drawn at all.
const COUNT: Record<string, { u: string; per?: number; max?: number }> = {
  tomato: { u: 'tomato' }, cucumber: { u: 'cucumber' }, onion: { u: 'onion' }, onion_r: { u: 'onion' }, lemon: { u: 'lemon' },
  potato: { u: 'potato', per: 0.2 }, potato_r: { u: 'potato', per: 0.2 }, carrot: { u: 'carrot', per: 100 },
  apples: { u: 'apple' }, apples_r: { u: 'apple' }, pepper: { u: 'pepper' }, avocado: { u: 'avocado' }, beets: { u: 'beet' },
  bananas: { u: 'banana' }, eggs: { u: 'egg', max: 12 }, hotdogs: { u: 'hotdog' }, yogurt: { u: 'yogurt' },
};
const aspectOf = (key: string) => ASPECT[key] ?? ASPECT[`ic:${key}`] ?? BASE_ASPECT[key] ?? 1;
const fit = (ar: number, w: number, h: number): [number, number] => (w / h > ar ? [h * ar, h] : [w, w / ar]);
const levelOf = (it: Item) => {
  const c = CAT[it.key];
  const f = it.q == null || !c.q ? 1 : Math.min(1, Math.max(0.08, it.q / c.q));
  return it.st === 'low' ? Math.min(f, 0.3) : f;
};
// Pieces in one row, or two rows (the back one a little higher and smaller) when there are many.
function pile(n: number, ar: number, bw: number, bh: number) {
  const back = n > 4 ? Math.floor(n / 2) : 0;
  const front = n - back;
  const o = 0.68;
  const lift = back ? 0.36 : 0;
  let w1 = bw / (1 + o * (Math.max(front, back) - 1));
  let h1 = w1 / ar;
  if (h1 * (1 + lift) > bh) {
    h1 = bh / (1 + lift);
    w1 = h1 * ar;
  }
  const out: Box[] = [];
  const row = (cnt: number, yb: number, s: number) => {
    const ww = w1 * s;
    const hh = h1 * s;
    const x0 = (bw - ww * (1 + o * (cnt - 1))) / 2;
    for (let i = 0; i < cnt; i++) out.push([x0 + i * ww * o, yb - hh, ww, hh]);
  };
  if (back) row(back, bh - h1 * lift, 0.92);
  row(front, bh, 1);
  return out;
}
function Shade({ b }: { b: Box }) {
  const sh = Math.max(4, b[2] * 0.26);
  return <Image source={SHADOW} pointerEvents="none" style={{ position: 'absolute', left: b[0] - b[2] * 0.06, top: b[1] + b[3] - sh * 0.55, width: b[2] * 1.12, height: sh }} contentFit="fill" />;
}
// A separate photo for this exact amount, when there is one (see VAR in fridgeArt).
const JARV = new Set(['rice']);
function variantOf(it: Item): string | null {
  const q = it.q ?? 1;
  if (JARV.has(it.key)) return it.st === 'none' ? 'jar_empty' : levelOf(it) > 0.55 ? 'jar_full' : 'jar_half';
  if (it.key === 'carrot') return `carrot${Math.min(5, Math.max(1, Math.ceil(q / 100 - 0.01)))}`;
  if (it.key === 'dill') return `dill${Math.min(3, Math.max(1, Math.ceil(q - 0.01)))}`;
  if (it.key === 'baguette') return `baguette${Math.min(2, Math.max(1, Math.ceil(q - 0.01)))}`;
  const lv = levelOf(it);
  const three = (pre: string) => `${pre}_${lv > 0.55 ? 1 : lv > 0.22 ? 2 : 3}`;
  if (it.key === 'cheese') return three('cheese');
  if (it.key === 'mayo') return three('mayo');
  if (it.key === 'chocolate') return three('choc');
  if (it.key === 'eggs') return q >= 8 ? 'eggs_10' : q >= 3 ? 'eggs_5' : 'eggs_2';
  if (it.key === 'chicken') { const n = q / 150; return n > 2.5 ? 'chicken_1' : n > 1.5 ? 'chicken_2' : 'chicken_3'; }
  if (it.key === 'potato' || it.key === 'potato_r') {
    const n = q / 0.2;
    return n <= 3.5 ? 'potato3' : n <= 6.5 ? 'potato5' : 'potato10';
  }
  return null;
}
const hasEmptyView = (key: string) => JARV.has(key);

// Which picture of the fridge photo to show for this amount: the full one (IN) or a fewer-pieces one (FV).
function inPhoto(it: Item): number | null {
  if (it.slot !== it.key || !IN[it.key]) return null;
  const q = it.q ?? 1;
  const cnt = (max: number, per = 1) => Math.min(max, Math.max(1, Math.ceil(q / per - 0.01)));
  let v: string | null = null;
  if (it.key === 'onion') v = `onion_${cnt(3)}`;
  else if (it.key === 'potato') v = `potato_${cnt(5, 0.25)}`;
  else if (it.key === 'carrot') v = `carrot_${cnt(4, 125)}`;
  else if (it.key === 'tomato') v = `tomato_${cnt(3)}`;
  else if (it.key === 'eggs') v = q >= 6 ? null : q >= 3 ? 'eggs_4' : 'eggs_2';
  else if (it.key === 'milk') { const lv = levelOf(it); v = lv > 0.6 ? 'milk_1' : lv > 0.25 ? 'milk_2' : 'milk_3'; }
  else if (it.key === 'butter' || it.key === 'cheese') { const lv = levelOf(it); v = lv > 0.6 ? null : lv > 0.3 ? `${it.key}_2` : `${it.key}_3`; }
  else if (it.key === 'chicken') { const n = cnt(3, 200); v = n >= 3 ? null : `chicken_${n}`; }
  else if (it.key === 'cucumber') v = q < 2 ? 'cucumber_1' : null;
  else if (it.key === 'dill') v = it.st === 'low' || q < 1 ? 'dill_2' : null;
  else if (it.key === 'lemon') v = q < 0.5 ? 'lemon_2' : null;
  else if (it.key === 'oil') { const lv = levelOf(it); v = lv > 0.6 ? null : lv > 0.3 ? 'oil_2' : 'oil_3'; }
  else if (it.key === 'mustard') v = it.st === 'low' ? 'mustard_2' : null;
  return (v && FV[v]) || IN[it.key];
}

// Which of the one-by-one photos to show for this amount (null when the product has none).
const NP_HALF = new Set(['broccoli', 'cabbage', 'greenonion', 'ham', 'mayo', 'mince', 'mushrooms', 'pelmeni', 'sausage', 'water']);
function npPhoto(it: Item): string | null {
  const k = it.key;
  if (!NP[k]) return null;
  const q = it.q ?? 1;
  const n = (max: number) => Math.min(max, Math.max(1, Math.ceil(q - 0.01)));
  let v: string | null = null;
  if (['apples', 'avocado', 'bananas', 'beets', 'pepper'].includes(k)) { const c = n(3); v = c >= 3 ? null : `${k}_${c}`; }
  else if (k === 'garlic') v = q < 1.5 ? 'garlic_1' : null;
  else if (k === 'yogurt') v = q < 1.5 ? 'yogurt_1' : null;
  else if (k === 'hotdogs') v = q <= 3 ? 'hotdogs_2' : null;
  else if (NP_HALF.has(k)) v = levelOf(it) <= 0.55 ? `${k}_2` : null;
  return v && NP[v] ? v : k;
}

function Product({ it, w, h, photo }: { it: Item; w: number; h: number; photo?: boolean }) {
  const key = it.key;
  const ph = photo ? inPhoto(it) : null;
  if (ph) return <Image source={ph} pointerEvents="none" style={{ width: w, height: h }} contentFit="fill" />;
  const np = npPhoto(it);
  if (np) {
    const A = NP_ASPECT as Record<string, number>;
    // Fit the full photo into the box, then the fewer-pieces one at the same scale height-wise.
    const [, fh] = fit(A[key] ?? 1, w, h);
    const [nw, nh] = fit(A[np] ?? 1, w, fh);
    const nb: Box = [(w - nw) / 2, h - nh, nw, nh];
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Shade b={nb} />
        <Image source={NP[np]} style={{ position: 'absolute', left: nb[0], top: nb[1], width: nw, height: nh }} contentFit="fill" />
      </View>
    );
  }
  const v = variantOf(it);
  if (v && VAR[v]) {
    const [vw, vh] = fit(VAR_ASPECT[v] ?? 1, w, h);
    const vb: Box = [(w - vw) / 2, h - vh, vw, vh];
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Shade b={vb} />
        <Image source={VAR[v]} style={{ position: 'absolute', left: vb[0], top: vb[1], width: vw, height: vh }} contentFit="fill" />
      </View>
    );
  }
  const cnt = COUNT[key];
  if (cnt && UNIT[cnt.u] && it.q != null) {
    const n = Math.min(cnt.max ?? 8, Math.max(1, Math.ceil(cnt.per ? it.q / cnt.per - 0.01 : it.q - 0.01)));
    const boxes = pile(n, aspectOf(`u_${cnt.u}`), w, h);
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {boxes.map((b, i) => <Shade key={`s${i}`} b={b} />)}
        {boxes.map((b, i) => (
          <Image key={i} source={UNIT[cnt.u]} style={{ position: 'absolute', left: b[0], top: b[1], width: b[2], height: b[3] }} contentFit="contain" />
        ))}
      </View>
    );
  }
  const [dw, dh] = fit(aspectOf(key), w, h);
  const b: Box = [(w - dw) / 2, h - dh, dw, dh];
  const lv = LEVEL[key];
  const f = lv && EMPTY[key] ? levelOf(it) : 1;
  const show = lv ? dh * (1 - lv[1] + f * (lv[1] - lv[0])) : dh;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Shade b={b} />
      {f < 0.999 ? (
        <View style={{ position: 'absolute', left: b[0], top: b[1], width: dw, height: dh }}>
          <Image source={EMPTY[key]} style={{ width: dw, height: dh }} contentFit="fill" />
          <View style={{ position: 'absolute', left: 0, bottom: 0, width: dw, height: show, overflow: 'hidden' }}>
            <Image source={ICON[key]} style={{ position: 'absolute', left: 0, bottom: 0, width: dw, height: dh }} contentFit="fill" />
          </View>
        </View>
      ) : (
        <Image source={ICON[key]} style={{ position: 'absolute', left: b[0], top: b[1], width: dw, height: dh }} contentFit="fill" />
      )}
    </View>
  );
}

// `ask`: a counter from the screen's plus button; each new value opens the product picker.
export function FridgeStage({ ask = 0, children }: { ask?: number; children?: React.ReactNode }) {
  const k = useScale();
  const t = useTheme();
  const { fridgeModel, setShelf, fridge, removeFridge, shop, addShop } = useStore();
  const spec = MODELS[fridgeModel] ?? MODELS.classic;
  const [items, setItems] = useState<Item[]>([]);
  const [ready, setReady] = useState(false);
  const [width, setWidth] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const [picker, setPicker] = useState<string | null>(null); // slot to fill, or '' for "first free one"
  const [quick, setQuick] = useState(false); // «Що є вдома?»: many products at once
  const [rescue, setRescue] = useState<number | null>(null); // the spoiling product whose dishes are shown
  const [fold, setFold] = useState(''); // the place whose products are listed
  const [find, setFind] = useState('');
  const txt = { fontFamily: font, fontSize: 14.4 * k, lineHeight: 17.3 * k, color: t.text };

  const [seen, setSeen] = useState(ask);
  if (ask !== seen) {
    setSeen(ask);
    setQuick(true);
  }
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((s) => s && setItems(JSON.parse(s)))
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(items)).catch(() => {});
  }, [items, ready]);
  // The shelves are part of "what is at home": the shopping list and the recipes see them.
  const mirror = useRef(setShelf);
  useEffect(() => {
    mirror.current = setShelf;
  });
  // Not before the first look at what cooking has taken (below), or the mirror would put it all back.
  const [synced, setSynced] = useState(false);
  useEffect(() => {
    if (ready && synced) mirror.current(items.map(asPantry).filter((x): x is FridgeItem => !!x));
  }, [items, ready, synced]);
  // Cooking takes products out of the store's copy of the shelves; the picture follows: less on the
  // shelf, «мало» when under a third is left, «немає» when it is used up. It only ever takes away.
  useEffect(() => {
    if (!ready) return;
    const used: string[] = [];
    const next = !fridge.some((f) => f.id.startsWith('stage:')) ? items : items.map((it) => {
      const mine = asPantry(it);
      if (!mine || mine.unit === 'є' || it.q == null) return it;
      const now = fridge.find((f) => f.id === mine.id);
      if (now && now.qty >= mine.qty * 0.98) return it;
      used.push(CAT[it.key].n);
      if (!now) return { ...it, st: 'none' as St, q: 0 };
      const q = Math.round(it.q * (now.qty / mine.qty) * 100) / 100;
      return { ...it, q, st: (CAT[it.key].q && q <= CAT[it.key].q! * 0.3 ? 'low' : it.st) as St };
    });
    if (!used.length && synced) return;
    const id = setTimeout(() => {
      setSynced(true);
      if (!used.length) return;
      setItems(next);
      toast(used.length === 1 ? `Пішло на страву: ${used[0]}` : `Пішло на страву: ${used.length} продуктів з полиць`);
    }, 0);
    return () => clearTimeout(id);
    // Only when the store's copy changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, fridge]);
  // What was ticked in the shopping list takes its own place on the shelves, when that place is free.
  const bought = fridge.filter((f) => f.id.startsWith('shop:') && f.key);
  useEffect(() => {
    if (!ready || !bought.length) return;
    const moved: string[] = [];
    const add: Item[] = [];
    const all = [...Object.keys(spec.slots), ...Object.keys(RACKS.L.slots), ...Object.keys(RACKS.R.slots)];
    for (const f of bought) {
      const slot = all.find((s) => CAT[keyOf(s)] && pantryKey(keyOf(s)) === f.key && ![...items, ...add].some((it) => it.slot === s && it.st !== 'none'));
      if (!slot) continue;
      const c = CAT[keyOf(slot)];
      add.push({ id: Date.now() + add.length, slot, key: keyOf(slot), st: 'ok', q: c.q, exp: today() + c.d * DAY });
      moved.push(f.id);
    }
    if (!add.length) return;
    // After the screen has settled, so the products are seen arriving.
    const id = setTimeout(() => {
      setItems((xs) => [...xs.filter((x) => !add.some((a) => a.slot === x.slot)), ...add]);
      moved.forEach(removeFridge);
      toast(add.length === 1 ? `З покупок на полицю: ${CAT[add[0].key].n}` : `З покупок на полиці: ${add.length}`);
    }, 400);
    return () => clearTimeout(id);
    // Runs when something new was bought, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, bought.length]);
  const low = items.filter((it) => it.st !== 'ok' && CAT[it.key]);
  const lowNew = low.filter((it) => !shop.some((x) => !x.done && x.name.toLowerCase() === CAT[it.key].n.toLowerCase()));

  const slotsOf = (u: Unit) => (u === 'F' ? spec.slots : RACKS[u].slots);
  const exists = (slot: string) => !!slotsOf(unitOf(slot))[slot];
  const have = items.filter((it) => it.st !== 'none' && exists(it.slot));
  const taken = (slot: string) => items.some((it) => it.slot === slot && it.st !== 'none');
  const freeSlots = [...Object.keys(spec.slots), ...Object.keys(RACKS.L.slots), ...Object.keys(RACKS.R.slots)].filter((s) => !taken(s));
  const late = have.filter(soon).sort((a, b) => a.exp - b.exp);
  const all = [...have].sort((a, b) => CAT[a.key].n.localeCompare(CAT[b.key].n, 'uk'));
  const current = items.find((it) => it.id === open) ?? null;
  const saving = late.find((it) => it.id === rescue) ?? null;
  const saveKey = saving ? pantryKey(saving.key) : undefined;
  const saves = !saveKey
    ? []
    : recipes
      .filter((r) => needsOf(r.id).some(([key]) => key === saveKey))
      .map((r) => ({ r, missing: needsOf(r.id).filter(([key, n]) => INGREDIENTS[key] && INGREDIENTS[key].unit !== 'є' && key !== saveKey && haveOf(fridge, key) < n - 0.01).map(([key]) => INGREDIENTS[key].name) }))
      .sort((a, b) => a.missing.length - b.missing.length)
      .slice(0, 3);
  const patch = (id: number, p: Partial<Item>) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const remove = (id: number) => setItems((xs) => xs.filter((x) => x.id !== id));
  const put = (slot: string, key: string) => {
    const c = CAT[key];
    setItems((xs) => [...xs.filter((x) => !(x.slot === slot && x.st === 'none')), { id: Date.now(), slot, key, st: 'ok', q: c.q, exp: today() + c.d * DAY }]);
  };

  // The fridge body fills the screen minus a strip on each side where the racks peek in; the racks
  // stand right against it (4 pt apart) and come into view with a sideways swipe. All three pictures
  // are 1168 tall, so they share one scale.
  const gap = 2 * k;
  const [bx0, bx1] = spec.body;
  // The whole fridge is on screen as the tab opens: its height is what is left between its top
  // and the tab bar, so on a short phone it gets narrower and more of the racks shows at the sides.
  const { height: winH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [stageY, setStageY] = useState(0);
  const anchor = useRef<ComponentRef<typeof View>>(null);
  const room = winH - stageY - (Math.max(insets.bottom - 4 * k, 18 * k) + 62 * k) - 30 * k;
  const sc = width > 0 ? Math.min((width - 52 * k) / (bx1 - bx0), stageY > 0 ? Math.max(room, 260 * k) / spec.H : Infinity) : 0;
  const peek = (width - (bx1 - bx0) * sc) / 2;
  const stageH = spec.H * sc;
  const scrollTo = RACKS.L.W * sc + gap - peek;
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const centred = useRef(false);
  useEffect(() => {
    centred.current = false;
    pager.current?.scrollTo({ x: scrollTo, animated: false });
  }, [fridgeModel, scrollTo]);
  const at = (b: Box) => ({ position: 'absolute' as const, left: b[0] * sc, top: b[1] * sc, width: b[2] * sc, height: b[3] * sc });

  // One picture (a rack or the fridge) with its products and invisible tap areas on the free spots.
  const unit = (u: Unit, img: number, W: number, extra?: object) => {
    const slots = slotsOf(u);
    const mine = items.filter((it) => unitOf(it.slot) === u && exists(it.slot) && (it.st !== 'none' || hasEmptyView(it.key)));
    return (
      <View key={u} pointerEvents="box-none" style={[{ width: W * sc, height: stageH }, extra]}>
        <Image source={img} pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: W * sc, height: stageH }} contentFit="contain" accessibilityLabel={u === 'F' ? 'Відкритий холодильник' : 'Полиці з продуктами'} />
        {u === 'F' && spec.ice && <Image source={SPRITE.icetray} pointerEvents="none" style={at(spec.ice)} contentFit="contain" />}
        {Object.keys(slots)
          .filter((s) => !taken(s))
          .map((s) => (
            <Tap key={`s${s}`} onPress={() => (buzz(), setPicker(s))} accessibilityRole="button" accessibilityLabel="поставити сюди продукт" style={at(slots[s])} />
          ))}
        {mine.map((it) => {
          const b = boxOf(slots, it);
          return (
            <Tap key={it.id} onPress={() => (buzz(), setOpen(it.id))} accessibilityRole="button" accessibilityLabel={`${CAT[it.key].n}: ${ST[it.st]}, ${fmt(it)}`} style={at(b)}>
              <Product it={it} w={b[2] * sc} h={b[3] * sc} photo={u === 'F'} />
            </Tap>
          );
        })}
        {u === 'F' && (BACKS[fridgeModel] ?? []).map((b, i) => <Image key={`bk${i}`} source={BACK_SHADE} pointerEvents="none" style={at(b)} contentFit="fill" />)}
      </View>
    );
  };

  return (
    <View style={{ marginTop: 10 * k }}>

      {/* Rack, fridge, rack, side by side; the fridge photo's empty margins tuck under the racks. */}
      <View
        ref={anchor}
        onLayout={(e) => {
          setWidth(e.nativeEvent.layout.width);
          if (!stageY) anchor.current?.measureInWindow((_x, y) => y > 0 && setStageY(y));
        }}
        style={{ width: '100%', marginTop: 8 * k }}
      />
      {width > 0 && (
        <ScrollView
          horizontal
          ref={pager}
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -20 * k }}
          contentContainerStyle={{ paddingHorizontal: 20 * k, alignItems: 'flex-start' }}
          onContentSizeChange={() => {
            if (!centred.current) {
              centred.current = true;
              pager.current?.scrollTo({ x: scrollTo, animated: false });
            }
          }}
        >
          {unit('L', RACKS.L.img, RACKS.L.W)}
          {unit('F', spec.img, spec.W, { marginLeft: gap - bx0 * sc, marginRight: gap - (spec.W - bx1) * sc })}
          {unit('R', RACKS.R.img, RACKS.R.W)}
        </ScrollView>
      )}
      {have.length === 0 ? (
        // An empty fridge is filled in one go: tick everything you have, the shelves fill themselves.
        <View style={{ alignItems: 'center', gap: 8 * k, marginTop: 8 * k }}>
          <Tap to={0.96} onPress={() => (buzz(), setQuick(true))} accessibilityRole="button" style={{ height: 44 * k, paddingHorizontal: 22 * k, borderRadius: 22 * k, backgroundColor: t.text, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: fontMedium, fontSize: 15 * k, color: t.bg[0] }}>Що є вдома?</Text>
          </Tap>
          <Text style={[txt, { fontSize: 12 * k, lineHeight: 16 * k, opacity: 0.6, textAlign: 'center' }]}>познач усе, що маєш, і полиці заповняться самі</Text>
          <Tap onPress={() => (setItems(startItems()), setOpen(null))} accessibilityRole="button" hitSlop={8}>
            <Text style={[txt, { fontSize: 12 * k, opacity: 0.6, textDecorationLine: 'underline' }]}>заповнити прикладом, щоб подивитись</Text>
          </Tap>
        </View>
      ) : have.length < 4 ? (
        <Text style={[txt, { fontSize: 12 * k, lineHeight: 16 * k, opacity: 0.6, textAlign: 'center', marginTop: 6 * k }]}>торкнись продукту чи вільного місця · збоку полиці</Text>
      ) : null}

      {late.length > 0 && (
        <View style={{ marginTop: 26 * k }}>
          <Head icon="clock" color={SPOIL} title="Скоро зіпсується" note="з’їж першим · торкнись, щоб побачити страви" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 * k, marginTop: 8 * k }} contentContainerStyle={{ paddingHorizontal: 20 * k, gap: 14 * k }}>
            {late.map((it) => (
              <Tap key={it.id} onPress={() => (buzz(), setRescue(rescue === it.id ? null : it.id))} accessibilityRole="button" accessibilityLabel={`${CAT[it.key].n}: що приготувати`} accessibilityState={{ expanded: rescue === it.id }} style={{ width: 92 * k, alignItems: 'center', gap: 4 * k, opacity: saving && rescue !== it.id ? 0.45 : 1 }}>
                <BrownTile size={72 * k}>
                  <Image source={ICON[it.key]} style={{ width: 58 * k, height: 52 * k }} contentFit="contain" />
                </BrownTile>
                <Text style={[txt, { fontSize: 12 * k, lineHeight: 14 * k, textAlign: 'center' }]}>{CAT[it.key].n}</Text>
                <Text style={[txt, { fontSize: 12 * k, lineHeight: 14 * k, color: LOW, textAlign: 'center' }]}>{expText(it)}</Text>
              </Tap>
            ))}
          </ScrollView>
          {saving && (
            // The dishes that would use the product up before it spoils, the ones needing least first.
            <View style={{ marginTop: 10 * k, paddingLeft: 12 * k, borderLeftWidth: 2, borderLeftColor: SPOIL, gap: 8 * k }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
                <Text style={[txt, { flex: 1, fontSize: 13 * k }]}>{saves.length ? `${CAT[saving.key].n}: встигни приготувати` : `Для «${CAT[saving.key].n}» страв поки немає`}</Text>
                <Tap onPress={() => (buzz(), setOpen(saving.id))} accessibilityRole="button" hitSlop={8}>
                  <Text style={[txt, { fontSize: 12 * k, opacity: 0.6, textDecorationLine: 'underline' }]}>змінити</Text>
                </Tap>
              </View>
              {saves.map(({ r, missing }) => (
                <Tap key={r.id} onPress={() => router.push(`/recipe/${r.id}`)} accessibilityRole="button" accessibilityLabel={r.name} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10 * k, opacity: pressed ? 0.5 : 1 })}>
                  <Dish recipe={r} size={44 * k} />
                  <View style={{ flex: 1 }}>
                    <Text style={[txt, { fontSize: 13 * k, lineHeight: 16 * k }]}>{r.name}</Text>
                    <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 15 * k, color: missing.length ? t.textSoft : OK }}>{missing.length ? `докупити: ${missing.join(', ')}` : 'усе є вдома'}</Text>
                  </View>
                </Tap>
              ))}
            </View>
          )}
        </View>
      )}

      {low.length > 0 && (
        // What is running low or gone. A tap on a product puts it on the shopping list, the button puts all.
        <View style={{ marginTop: 26 * k }}>
          <Head icon="cart" color={LOW} title="Закінчується" count={low.length} note="торкнись продукту, щоб додати його в список покупок" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 * k, marginTop: 8 * k }} contentContainerStyle={{ paddingHorizontal: 20 * k, gap: 14 * k }}>
            {low.map((it) => {
              const listed = !lowNew.includes(it);
              return (
                <Tap
                  key={it.id}
                  to={0.94}
                  onPress={() => {
                    buzz();
                    if (listed) return toast('Уже в списку покупок');
                    addShop(CAT[it.key].n);
                    toast(`У список покупок: ${CAT[it.key].n}`);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${CAT[it.key].n}: ${listed ? 'уже в списку покупок' : 'додати в список покупок'}`}
                  style={{ width: 92 * k, alignItems: 'center', gap: 4 * k }}
                >
                  <View>
                    <BrownTile size={72 * k}>
                      <Image source={ICON[it.key]} style={{ width: 58 * k, height: 52 * k }} contentFit="contain" />
                    </BrownTile>
                    <View style={{ position: 'absolute', right: -5 * k, bottom: -5 * k, width: 24 * k, height: 24 * k, borderRadius: 12 * k, backgroundColor: listed ? OK : t.text, borderWidth: 2, borderColor: t.bg[0], alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={listed ? 'check' : 'plus'} size={12 * k} color={t.bg[0]} soft={0} />
                    </View>
                  </View>
                  <Text style={[txt, { fontSize: 12 * k, lineHeight: 14 * k, textAlign: 'center' }]}>{CAT[it.key].n}</Text>
                  <Text style={[txt, { fontSize: 12 * k, lineHeight: 14 * k, textAlign: 'center', color: listed ? OK : LOW }]}>{listed ? 'у списку' : ST[it.st]}</Text>
                </Tap>
              );
            })}
          </ScrollView>
          {lowNew.length > 1 && (
            <Tap
              onPress={() => {
                buzz();
                lowNew.forEach((it) => addShop(CAT[it.key].n));
                toast(`У список покупок: ${lowNew.length}`);
              }}
              accessibilityRole="button"
              style={{ alignSelf: 'flex-start', height: 36 * k, paddingHorizontal: 14 * k, borderRadius: 18 * k, backgroundColor: t.glass, alignItems: 'center', justifyContent: 'center', marginTop: 12 * k }}
            >
              <Text style={[txt, { fontFamily: fontMedium, fontSize: 13 * k }]}>Усе в список покупок · {lowNew.length}</Text>
            </Tap>
          )}
        </View>
      )}

      {children}

      {all.length > 0 && (
        // Everything at home, folded by where it stands; the search looks through all of it.
        <View style={{ marginTop: 26 * k }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
            <Head icon="basket" color={t.text} title="Усе, що є вдома" count={all.length} />
            <TextInput value={find} onChangeText={setFind} placeholder="знайти" placeholderTextColor={t.textSoft} autoCorrect={false} accessibilityLabel="Пошук у холодильнику" style={{ flex: 1, fontFamily: font, fontSize: 13 * k, color: t.text, backgroundColor: t.glass, borderRadius: 18 * k, paddingHorizontal: 14 * k, height: 36 * k, minWidth: 0, outlineStyle: 'none' } as any} />
          </View>
          {(find.trim() ? ([['', all.filter((it) => CAT[it.key].n.toLowerCase().includes(find.trim().toLowerCase()))]] as [string, Item[]][]) : PLACES.map((pl): [string, Item[]] => [pl, all.filter((it) => placeOf(spec, it.slot) === pl)]).filter(([, l]) => l.length)).map(([pl, list]) => {
            const shown = !pl || fold === pl;
            return (
              <View key={pl || 'find'}>
                {!!pl && (
                  <Tap onPress={() => (buzz(), setFold(shown ? '' : pl))} accessibilityRole="button" accessibilityState={{ expanded: shown }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8 * k, height: 48 * k, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(127,127,127,0.3)', opacity: pressed ? 0.5 : 1 })}>
                    <Text style={[txt, { flex: 1 }]}>{PLACE_NAME[pl]}</Text>
                    <Text style={[txt, { opacity: 0.6 }]}>{list.length}</Text>
                    <Text style={[txt, { opacity: 0.6, width: 14 * k, textAlign: 'center' }]}>{shown ? '−' : '+'}</Text>
                  </Tap>
                )}
                {shown &&
                  list.map((it) => (
                    <Tap key={it.id} onPress={() => (buzz(), setOpen(it.id))} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10 * k, paddingVertical: 7 * k, paddingLeft: pl ? 10 * k : 0, opacity: pressed ? 0.5 : 1 })}>
                      <View style={{ width: 8 * k, height: 8 * k, borderRadius: 4 * k, backgroundColor: soon(it) ? SPOIL : COLOR[it.st] }} />
                      <Text style={[txt, { flex: 1 }]}>{CAT[it.key].n}</Text>
                      <Text style={[txt, { opacity: 0.6 }, soon(it) && { color: LOW, opacity: 1 }]}>{soon(it) ? expText(it) : fmt(it)}</Text>
                    </Tap>
                  ))}
                {shown && !list.length && <Text style={[txt, { opacity: 0.6, marginTop: 10 * k }]}>нічого не знайшлося</Text>}
              </View>
            );
          })}
        </View>
      )}

      <ItemSheet
        spec={spec}
        item={current}
        onClose={() => setOpen(null)}
        onPatch={(p) => current && patch(current.id, p)}
        onRemove={() => current && (remove(current.id), setOpen(null))}
        onSwap={() => {
          if (!current) return;
          const slot = current.slot;
          remove(current.id);
          setOpen(null);
          setTimeout(() => setPicker(slot), 300);
        }}
      />
      <QuickFill
        open={quick}
        slots={freeSlots}
        spec={spec}
        onClose={() => setQuick(false)}
        onDone={(slots) => {
          setItems((xs) => [...xs.filter((x) => !slots.includes(x.slot)), ...slots.map((slot, i) => ({ id: Date.now() + i, slot, key: keyOf(slot), st: 'ok' as St, q: CAT[keyOf(slot)].q, exp: today() + CAT[keyOf(slot)].d * DAY }))]);
          setQuick(false);
          toast(`На полицях: +${slots.length}`);
        }}
      />
      <Picker
        spec={spec}
        slot={picker}
        freeSlots={freeSlots}
        taken={have.map((x) => x.key)}
        onClose={() => setPicker(null)}
        onPick={(slot, key) => {
          put(slot, key);
          setPicker(null);
        }}
      />
    </View>
  );
}

// One look for every block under the fridge: a coloured sign, the title, how many, and a line that
// says what the block is for.
export function Head({ icon, color, title, count, note }: { icon: Parameters<typeof Icon>[0]['name']; color: string; title: string; count?: number; note?: string }) {
  const k = useScale();
  const t = useTheme();
  return (
    <View style={{ flexShrink: 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * k }}>
        <Icon name={icon} size={17 * k} color={color} soft={0.35} />
        <Text style={{ fontFamily: fontMedium, fontSize: 15 * k, lineHeight: 19 * k, color: t.text }}>{title}</Text>
        {count != null && <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 19 * k, color: t.textSoft }}>{count}</Text>}
      </View>
      {!!note && <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 16 * k, color: t.textSoft, marginTop: 2 * k }}>{note}</Text>}
    </View>
  );
}

function Btn({ label, onPress, main, danger }: { label: string; onPress: () => void; main?: boolean; danger?: boolean }) {
  const k = useScale();
  const t = useTheme();
  return (
    <Tap
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({ flex: 1, height: 48 * k, borderRadius: 14 * k, borderWidth: 1, borderColor: main ? t.text : 'rgba(127,127,127,0.4)', backgroundColor: main ? t.text : 'transparent', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
    >
      <Text style={{ fontFamily: fontMedium, fontSize: 14.4 * k, color: main ? (t.text === '#FFFFFF' ? ink : '#FFFFFF') : danger ? NONE : t.text }}>{label}</Text>
    </Tap>
  );
}

function Cutout({ k: key, size }: { k: string; size: number }) {
  return (
    <BrownTile size={size}>
      <Image source={ICON[key]} style={{ width: size * 0.8, height: size * 0.74 }} contentFit="contain" />
    </BrownTile>
  );
}

function ItemSheet({ spec, item, onClose, onPatch, onRemove, onSwap }: { spec: Spec; item: Item | null; onClose: () => void; onPatch: (p: Partial<Item>) => void; onRemove: () => void; onSwap: () => void }) {
  const k = useScale();
  const t = useTheme();
  const { premium, showPaywall, shop, addShop } = useStore();
  const [last, setLast] = useState<Item | null>(item);
  // Keep the last item while the sheet slides away, so it does not go blank mid-animation.
  if (item && item !== last) setLast(item);
  const it = item ?? last;
  const txt = { fontFamily: font, fontSize: 14.4 * k, lineHeight: 17.3 * k, color: t.text };
  if (!it) return null;
  const c = CAT[it.key];
  const grams = gramsOf(it);
  const liquid = c.u === 'л' || c.u === 'мл';
  const kcal = grams == null ? null : Math.round((grams * c.kcal) / 100);
  const step = (dir: number) => {
    if (it.q == null) return;
    const q = Math.max(0, Math.round((it.q + dir * c.step) * 100) / 100);
    buzz();
    onPatch(q === 0 ? { q, st: 'none' } : { q });
  };
  const shift = (days: number) => onPatch({ exp: it.exp + days * DAY, manual: true });
  const line = { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const };
  return (
    <Sheet open={!!item} onClose={onClose}>
      <View style={{ gap: 14 * k }}>
        <View style={{ flexDirection: 'row', gap: 16 * k, alignItems: 'center' }}>
          <Cutout k={it.key} size={110 * k} />
          <View style={{ flex: 1, gap: 4 * k }}>
            <Text style={[txt, { fontFamily: fontMedium, fontSize: 20.2 * k, lineHeight: 23 * k }]}>{c.n}</Text>
            <Text style={[txt, { opacity: 0.6, fontSize: 12.2 * k }]}>{placeOf(spec, it.slot)}</Text>
            {it.st !== 'none' && <Text style={[txt, { fontSize: 12.2 * k }, soon(it) ? { color: LOW } : { opacity: 0.6 }]}>{expText(it)}</Text>}
          </View>
        </View>
        <View style={{ gap: 8 * k, paddingVertical: 4 * k, borderTopWidth: 1, borderBottomWidth: 1, borderColor: 'rgba(127,127,127,0.25)' }}>
          <View style={[line, { marginTop: 6 * k }]}>
            <Text style={[txt, { opacity: 0.6 }]}>у тебе</Text>
            <Text style={[txt, { fontFamily: fontMedium }]}>
              {it.st === 'none' ? 'закінчилось' : grams == null ? fmt(it) : c.u === 'г' || c.u === 'мл' ? fmt(it) : `${fmt(it)} · ≈${Math.round(grams)} ${liquid ? 'мл' : 'г'}`}
            </Text>
          </View>
          <View style={[line, { marginBottom: 6 * k }]}>
            <Text style={[txt, { opacity: 0.6 }]}>калорії</Text>
            {premium ? (
              <Text style={[txt, { fontFamily: fontMedium }]}>{kcal == null || it.st === 'none' ? `${c.kcal} ккал на 100 ${liquid ? 'мл' : 'г'}` : `${kcal} ккал · ${c.kcal} на 100 ${liquid ? 'мл' : 'г'}`}</Text>
            ) : (
              <Tap onPress={() => (onClose(), setTimeout(() => showPaywall(true), 300))} accessibilityRole="button">
                <Text style={[txt, { fontFamily: fontMedium, color: LOW }]}>у Buzzcook+ →</Text>
              </Tap>
            )}
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 * k }}>
          {(['ok', 'low', 'none'] as St[]).map((s) => (
            <Tap
              key={s}
              onPress={() => (buzz(), onPatch({ st: s }))}
              accessibilityRole="button"
              accessibilityState={{ selected: it.st === s }}
              style={{ flex: 1, height: 42 * k, borderRadius: 12 * k, borderWidth: 1, borderColor: it.st === s ? COLOR[s] : 'rgba(127,127,127,0.4)', flexDirection: 'row', gap: 6 * k, alignItems: 'center', justifyContent: 'center' }}
            >
              <View style={{ width: 9 * k, height: 9 * k, borderRadius: 5 * k, backgroundColor: COLOR[s] }} />
              <Text style={[txt, { opacity: it.st === s ? 1 : 0.6 }]}>{ST[s]}</Text>
            </Tap>
          ))}
        </View>
        {it.q != null && it.st !== 'none' && (
          <View style={line}>
            <Text style={[txt, { opacity: 0.6 }]}>скільки</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 * k }}>
              <Round label="−" onPress={() => step(-1)} />
              <Text style={[txt, { fontFamily: fontMedium, minWidth: 70 * k, textAlign: 'center' }]}>{fmt(it)}</Text>
              <Round label="+" onPress={() => step(1)} />
            </View>
          </View>
        )}
        {it.st !== 'none' && (
          <View style={line}>
            <Text style={[txt, { opacity: 0.6 }]}>термін</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 * k }}>
              <Round label="−" onPress={() => shift(-1)} />
              <Text style={[txt, { fontFamily: fontMedium, minWidth: 110 * k, textAlign: 'center' }, soon(it) && { color: LOW }]}>{expText(it)}</Text>
              <Round label="+" onPress={() => shift(1)} />
            </View>
          </View>
        )}
        <Text style={[txt, { fontSize: 12 * k, opacity: 0.55 }]}>
          {it.manual ? 'термін змінено вручну' : `типовий термін для «${c.n}»: ${c.d >= 60 ? `~${Math.round(c.d / 30)} міс.` : `${c.d} дн.`} від покупки`}
        </Text>
        {/* Finished: one tap marks it «немає» and puts it on the shopping list. */}
        <View style={{ flexDirection: 'row' }}>
          <Btn
            label="закінчилось, у список покупок"
            onPress={() => {
              onPatch({ st: 'none' });
              if (!shop.some((x) => !x.done && x.name.toLowerCase() === c.n.toLowerCase())) addShop(c.n);
              toast('Додано в список покупок');
              onClose();
            }}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 * k }}>
          <Btn label="замінити на свій" onPress={onSwap} />
          <Btn label="прибрати" danger onPress={onRemove} />
        </View>
        <Btn label="готово" main onPress={onClose} />
      </View>
    </Sheet>
  );
}

function Round({ label, onPress }: { label: string; onPress: () => void }) {
  const k = useScale();
  const t = useTheme();
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={label === '+' ? 'більше' : 'менше'} style={({ pressed }) => ({ width: 36 * k, height: 36 * k, borderRadius: 18 * k, borderWidth: 1, borderColor: 'rgba(127,127,127,0.5)', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
      <Text style={{ fontFamily: fontMedium, fontSize: 15.8 * k, color: t.text, lineHeight: 17.3 * k }}>{label}</Text>
    </Tap>
  );
}

// «Що є вдома?»: every product that has its own place on the shelves, as pictures. Tick all you have
// and they are put in their places at once, with the usual amount and shelf life (both can be changed after).
function QuickFill({ open, slots, spec, onClose, onDone }: { open: boolean; slots: string[]; spec: Spec; onClose: () => void; onDone: (slots: string[]) => void }) {
  const k = useScale();
  const t = useTheme();
  const [on, setOn] = useState<string[]>([]);
  const { height: winH } = useWindowDimensions();
  const txt = { fontFamily: font, fontSize: 14.4 * k, lineHeight: 17.3 * k, color: t.text };
  const tile = 70 * k;
  const groups = PLACES.map((pl): [string, string[]] => [pl, slots.filter((s) => CAT[keyOf(s)] && placeOf(spec, s) === pl).sort((a, b) => CAT[keyOf(a)].n.localeCompare(CAT[keyOf(b)].n, 'uk'))]).filter(([, l]) => l.length);
  const close = () => (setOn([]), onClose());
  return (
    <Sheet open={open} onClose={close}>
      <View style={{ gap: 12 * k }}>
        <Text style={[txt, { fontFamily: fontMedium, fontSize: 18.7 * k }]}>Що є вдома?</Text>
        <Text style={[txt, { opacity: 0.6, fontSize: 12.2 * k }]}>познач усе, що маєш. Кількість і термін можна поправити потім.</Text>
        <ScrollView style={{ maxHeight: Math.min(400 * k, winH - 420 * k) }}>
          {groups.map(([pl, list]) => (
            <View key={pl} style={{ marginBottom: 14 * k }}>
              <Text style={[txt, { fontSize: 12 * k, opacity: 0.6, marginBottom: 8 * k }]}>{PLACE_NAME[pl]}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 * k }}>
                {list.map((s) => {
                  const picked = on.includes(s);
                  return (
                    <Tap key={s} to={0.94} onPress={() => (buzz(), setOn((v) => (picked ? v.filter((x) => x !== s) : [...v, s])))} accessibilityRole="checkbox" accessibilityState={{ checked: picked }} accessibilityLabel={CAT[keyOf(s)].n} style={{ width: tile, alignItems: 'center', gap: 4 * k }}>
                      <View style={{ borderRadius: 16 * k, borderWidth: 2, borderColor: picked ? OK : 'transparent' }}>
                        <Cutout k={keyOf(s)} size={tile - 4} />
                      </View>
                      <Text style={[txt, { fontSize: 12 * k, lineHeight: 14 * k, textAlign: 'center' }, picked && { color: OK }]}>{CAT[keyOf(s)].n}</Text>
                    </Tap>
                  );
                })}
              </View>
            </View>
          ))}
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: 10 * k }}>
          <Tap onPress={close} accessibilityRole="button" style={{ height: 48 * k, paddingHorizontal: 18 * k, borderRadius: 14 * k, borderWidth: 1, borderColor: 'rgba(127,127,127,0.4)', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: fontMedium, fontSize: 14.4 * k, color: t.text }}>скасувати</Text>
          </Tap>
          <Btn label={on.length ? `поставити · ${on.length}` : 'познач продукти'} main onPress={() => on.length && (onDone(on), setOn([]))} />
        </View>
      </View>
    </Sheet>
  );
}

function Picker({ spec, slot, freeSlots, taken, onClose, onPick }: { spec: Spec; slot: string | null; freeSlots: string[]; taken: string[]; onClose: () => void; onPick: (slot: string, key: string) => void }) {
  const k = useScale();
  const t = useTheme();
  const [q, setQ] = useState('');
  const target = slot === '' ? freeSlots[0] : slot;
  const where = target ? placeOf(spec, target) : 'холодильник';
  // Show first what usually lives where the spot is: freezer food for the freezer, pantry food for the racks.
  const fits = (key: string) => (where === 'морозилка' ? CAT[key].s === 'морозилка' : where === 'полиця' ? CAT[key].s === SHELF : CAT[key].s !== 'морозилка' && CAT[key].s !== SHELF);
  const keys = useMemo(
    () => Object.keys(CAT).filter((x) => !taken.includes(x)).sort((a, b) => Number(fits(b)) - Number(fits(a)) || Number(a.startsWith('p:')) - Number(b.startsWith('p:')) || CAT[a].n.localeCompare(CAT[b].n, 'uk')),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [taken, where],
  );
  const shown = keys.filter((x) => !q.trim() || CAT[x].n.includes(q.trim().toLowerCase()));
  const txt = { fontFamily: font, fontSize: 14.4 * k, lineHeight: 17.3 * k, color: t.text };
  const tile = 70 * k;
  return (
    <Sheet open={slot !== null} onClose={() => (setQ(''), onClose())}>
      {!target ? (
        <View style={{ gap: 12 * k }}>
          <Text style={[txt, { fontFamily: fontMedium, fontSize: 18.7 * k }]}>Немає вільного місця</Text>
          <Text style={[txt, { opacity: 0.6 }]}>прибери або заміни якийсь продукт, і його місце звільниться.</Text>
          <Btn label="зрозуміло" main onPress={onClose} />
        </View>
      ) : (
        <View style={{ gap: 12 * k }}>
          <Text style={[txt, { fontFamily: fontMedium, fontSize: 18.7 * k }]}>Що в тебе є?</Text>
          <Text style={[txt, { opacity: 0.6, fontSize: 12.2 * k }]}>{where === 'полиця' ? 'місце на полиці' : `місце в ${where === 'морозилка' ? 'морозилці' : 'холодильнику'}`} · вибери продукт, і він стане сюди з типовим терміном</Text>
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="пошук: ковбаса, сир, яблука…"
            placeholderTextColor="rgba(127,127,127,0.8)"
            autoCorrect={false}
            style={{ fontFamily: font, fontSize: 14.4 * k, color: t.text, borderWidth: 1, borderColor: 'rgba(127,127,127,0.4)', borderRadius: 12 * k, paddingHorizontal: 12 * k, height: 44 * k }}
          />
          <ScrollView style={{ maxHeight: 360 * k }} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 * k }}>
              {shown.map((x) => (
                <Tap key={x} onPress={() => (buzz(), setQ(''), onPick(target, x))} accessibilityRole="button" style={({ pressed }) => ({ width: tile, alignItems: 'center', gap: 4 * k, opacity: pressed ? 0.5 : 1 })}>
                  <Cutout k={x} size={tile} />
                  <Text numberOfLines={2} style={[txt, { fontSize: 12 * k, lineHeight: 11.5 * k, textAlign: 'center' }]}>{CAT[x].n}</Text>
                </Tap>
              ))}
              {!shown.length && <Text style={[txt, { opacity: 0.6 }]}>такого поки немає в каталозі.</Text>}
            </View>
          </ScrollView>
          <Btn label="скасувати" onPress={() => (setQ(''), onClose())} />
        </View>
      )}
    </Sheet>
  );
}
