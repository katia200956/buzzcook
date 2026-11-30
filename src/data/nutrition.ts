import { products } from './foods';
import { INGREDIENTS } from './pantry';
import { NEW_F } from './newMeta';

// Calories of the ingredients the recipes, the fridge and the shopping list share, taken from the food base:
// ingredient -> [product in foodbase.ts, edible share] (an avocado is 70 % flesh, ready udon weighs more than dry).
const F: Record<string, [string, number?]> = {
  ...NEW_F,
  shrimp: ['креветки сирі'], chicken: ['куряче стегно без шкіри'], salmon: ['лосось'], avocado: ['авокадо', 0.7], tomato: ['помідор'], cherry: ['помідори чері'],
  lettuce: ['салат листовий'], spinach: ['шпинат'], pumpkin: ['гарбуз', 0.85], onion: ['цибуля ріпчаста', 0.9], redonion: ['червона цибуля', 0.9], garlic: ['часник'],
  broccoli: ['броколі'], cucumber: ['огірок'], radish: ['редиска'], sweetpotato: ['батат', 0.85], carrot: ['морква', 0.9], zucchini: ['цукіні'], raspberry: ['малина'],
  blueberry: ['лохина'], strawberry: ['полуниця'], edamame: ['едамаме'], egg: ['яйце куряче', 0.88], feta: ['фета'], yogurt: ['грецький йогурт 2%'], cream: ['вершки 10%'],
  parmesan: ['пармезан'], butter: ['масло вершкове 82%'], bread: ['хліб на заквасці'], granola: ['гранола'], rice: ['рис білий'], quinoa: ['кіноа'], spaghetti: ['спагеті'],
  chickpeas: ['нут консервований'], broth: ['бульйон овочевий'], pumpkinseeds: ['гарбузове насіння'], oil: ['олія оливкова'], mustard: ['гірчиця'], honey: ['мед'],
  teriyaki: ['соус теріякі'], soy: ['соєвий соус'], tahini: ['тахіні'], sesame: ['кунжут'], cottage: ['сир кисломолочний 5%'], sourcream: ['сметана 15%'], milk: ['молоко 2,5%'],
  tofu: ['тофу'], chickenbreast: ['куряче філе'], chickenmince: ['фарш курячий'], turkey: ['філе індички'], hake: ['хек'], tuna: ['тунець у власному соку'],
  banana: ['банан', 0.65], bellpepper: ['перець болгарський', 0.85], beet: ['буряк', 0.85], cabbage: ['капуста білокачанна', 0.9], potato: ['картопля', 0.85], eggplant: ['баклажан', 0.9],
  olives: ['маслини'], greenbeans: ['стручкова квасоля'], tomatocan: ['томати в соку'], oats: ['вівсяні пластівці'], flour: ['борошно пшеничне'], walnut: ['волоські горіхи'],
  buckwheat: ['гречка'], bulgur: ['булгур'], lentils: ['сочевиця червона'], beans: ['квасоля консервована'], lavash: ['лаваш'], ricenoodles: ['рисова локшина'],
  tomatopaste: ['томатна паста'], peanutbutter: ['арахісова паста'], mango: ['манго', 0.65], orange: ['апельсин', 0.7], lime: ['лайм', 0.5], pear: ['груша', 0.9],
  shallot: ['шалот', 0.9], mushrooms: ['печериці'], stirfry: ['овочева суміш заморожена'], creamcheese: ['вершковий сир'], cream33: ['вершки 33%'], plantcream: ['вершки 20%'],
  mascarpone: ['маскарпоне'], mozzarella: ['моцарела'], hardcheese: ['сир твердий'], kefir: ['кефір 2,5%'], beef: ['яловичина пісна'], beefribs: ['яловичі ребра', 0.7],
  trout: ['форель'], smokedtrout: ['форель слабосолена'], tunasteak: ['тунець свіжий'], turkeyham: ['шинка варена'], semolina: ['манка'], poppy: ['кунжут'],
  chocolate: ['чорний шоколад 70%'], cocoa: ['какао-порошок'], pistachiopaste: ['мигдальна паста'], pistachioflour: ['фісташки'], driedraspberry: ['журавлина сушена'],
  coconutflakes: ['кокосова стружка'], tapioca: ['крохмаль'], ricefloursticky: ['борошно рисове'], riceflour: ['борошно рисове'], puffpastry: ['листкове тісто'],
  breadcrumbs: ['панірувальні сухарі'], cornflakes: ['кукурудзяні пластівці'], udon: ['локшина удон', 0.45], tortilla: ['тортилья'], coconutmilk: ['кокосове молоко'],
  orangejuice: ['апельсиновий сік'], mayo: ['майонез'], sugar: ['цукор'], cornstarch: ['крохмаль'], maple: ['кленовий сироп'], sesameoil: ['олія кунжутна'],
  chiliOil: ['олія соняшникова'], hotsauce: ['соус шрірача'], oyster: ['соус барбекю'], curry: ['аджика'], doubanjiang: ['аджика'], caesar: ['соус цезар'],
  mushroomsauce: ['соус сирний'],
};

const byName = new Map(products.map((p) => [p.name, p]));
export type Macro = { kcal: number; p: number; c: number; f: number };
export const ZERO: Macro = { kcal: 0, p: 0, c: 0, f: 0 };

// One amount of an ingredient in its own unit (pieces go through the weight of one piece).
export function keyNutrition(key: string, n: number): Macro {
  const map = F[key];
  const food = map && byName.get(map[0]);
  const ing = INGREDIENTS[key];
  if (!food || !ing || !n) return ZERO;
  const grams = (ing.unit === 'шт' ? n * (ing.g ?? 60) : n) * (map[1] ?? 1);
  const k = grams / 100;
  return { kcal: food.kcal * k, p: food.p * k, c: food.c * k, f: food.f * k };
}

export const sumNutrition = (items: [string, number][] = []): Macro =>
  items.reduce((a, [key, n]) => {
    const x = keyNutrition(key, n);
    return { kcal: a.kcal + x.kcal, p: a.p + x.p, c: a.c + x.c, f: a.f + x.f };
  }, ZERO);
