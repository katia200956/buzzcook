import { byId, DAYS, PlanItem } from '.';
import { NEW_ING, NEW_NEEDS } from './newMeta';

// Ingredients as the fridge and the shopping list count them. Recipe texts say "1 ст. л." or "жменя",
// so each recipe also lists what it takes in grams, millilitres or pieces. Things nobody weighs
// (salt, oil, spices, herbs, sauces) are "staples": the fridge only knows whether they are at home.
export type Unit = 'г' | 'мл' | 'шт' | 'є';

export const SECTIONS = ['овочі й фрукти', 'м’ясо й риба', 'молочне й яйця', 'крупи, хліб, бобові', 'зелень, соуси, спеції', 'інше'] as const;
export type Section = (typeof SECTIONS)[number];

// `g` is the weight of one piece, so a scanned pack in grams can stand in for pieces and back.
// `alias` words find the ingredient in a scanned or typed product name.
type Ing = { name: string; unit: Unit; sec: Section; g?: number; alias?: string[] };

const VEG: Section = 'овочі й фрукти';
const MEAT: Section = 'м’ясо й риба';
const MILK: Section = 'молочне й яйця';
const DRY: Section = 'крупи, хліб, бобові';
const HERB: Section = 'зелень, соуси, спеції';

export const INGREDIENTS: Record<string, Ing> = {
  ...(NEW_ING as Record<string, Ing>),
  shrimp: { name: 'креветки', unit: 'г', sec: MEAT, alias: ['кревет'] },
  chicken: { name: 'куряче стегно', unit: 'г', sec: MEAT, alias: ['курк', 'куряч', 'стегн'] },
  salmon: { name: 'філе лосося', unit: 'г', sec: MEAT, alias: ['лосос', 'сьомг'] },
  avocado: { name: 'авокадо', unit: 'шт', sec: VEG, g: 200, alias: ['авокадо'] },
  tomato: { name: 'помідор', unit: 'шт', sec: VEG, g: 120, alias: ['помідор', 'томат'] },
  cherry: { name: 'помідори чері', unit: 'г', sec: VEG, alias: ['чері'] },
  lettuce: { name: 'листя салату', unit: 'г', sec: VEG, alias: ['салат', 'айсберг', 'ромен'] },
  spinach: { name: 'шпинат', unit: 'г', sec: VEG, alias: ['шпинат'] },
  pumpkin: { name: 'гарбуз', unit: 'г', sec: VEG, alias: ['гарбуз'] },
  onion: { name: 'цибуля', unit: 'шт', sec: VEG, g: 80, alias: ['цибул'] },
  redonion: { name: 'червона цибуля', unit: 'шт', sec: VEG, g: 80, alias: ['червона цибул'] },
  garlic: { name: 'часник, зубчики', unit: 'шт', sec: VEG, g: 5, alias: ['часник'] },
  broccoli: { name: 'броколі', unit: 'г', sec: VEG, alias: ['броколі'] },
  cucumber: { name: 'огірок', unit: 'шт', sec: VEG, g: 120, alias: ['огір'] },
  radish: { name: 'редиска', unit: 'шт', sec: VEG, g: 15, alias: ['редис'] },
  sweetpotato: { name: 'батат', unit: 'шт', sec: VEG, g: 250, alias: ['батат'] },
  carrot: { name: 'морква', unit: 'шт', sec: VEG, g: 80, alias: ['морк'] },
  zucchini: { name: 'цукіні', unit: 'шт', sec: VEG, g: 250, alias: ['цукіні', 'кабач'] },
  raspberry: { name: 'малина', unit: 'г', sec: VEG, alias: ['малин'] },
  blueberry: { name: 'чорниця', unit: 'г', sec: VEG, alias: ['чорниц', 'лохин'] },
  strawberry: { name: 'полуниця', unit: 'шт', sec: VEG, g: 15, alias: ['полуниц'] },
  edamame: { name: 'едамаме', unit: 'г', sec: VEG, alias: ['едамаме'] },
  egg: { name: 'яйця', unit: 'шт', sec: MILK, g: 55, alias: ['яйц', 'яєць'] },
  feta: { name: 'фета', unit: 'г', sec: MILK, alias: ['фета', 'бринз'] },
  yogurt: { name: 'грецький йогурт', unit: 'г', sec: MILK, alias: ['йогурт'] },
  cream: { name: 'вершки 10%', unit: 'мл', sec: MILK, alias: ['вершк'] },
  parmesan: { name: 'пармезан', unit: 'г', sec: MILK, alias: ['пармезан'] },
  butter: { name: 'вершкове масло', unit: 'г', sec: MILK, alias: ['вершкове масло', 'масло вершк'] },
  bread: { name: 'хліб на заквасці', unit: 'г', sec: DRY, alias: ['хліб'] },
  granola: { name: 'гранола', unit: 'г', sec: DRY, alias: ['гранол', 'мюслі'] },
  rice: { name: 'рис', unit: 'г', sec: DRY, alias: ['рис'] },
  quinoa: { name: 'кіноа', unit: 'г', sec: DRY, alias: ['кіноа'] },
  spaghetti: { name: 'спагеті', unit: 'г', sec: DRY, alias: ['спагеті', 'макарон', 'паста'] },
  chickpeas: { name: 'нут', unit: 'г', sec: DRY, alias: ['нут'] },
  broth: { name: 'овочевий бульйон', unit: 'мл', sec: DRY, alias: ['бульйон'] },
  pumpkinseeds: { name: 'гарбузове насіння', unit: 'є', sec: DRY, alias: ['насіння'] },
  oil: { name: 'оливкова олія', unit: 'є', sec: HERB, alias: ['олія'] },
  mustard: { name: 'діжонська гірчиця', unit: 'є', sec: HERB, alias: ['гірчиц'] },
  lemon: { name: 'лимон', unit: 'є', sec: HERB, alias: ['лимон'] },
  honey: { name: 'мед', unit: 'є', sec: HERB, alias: ['мед'] },
  salt: { name: 'сіль', unit: 'є', sec: HERB, alias: ['сіль'] },
  pepper: { name: 'чорний перець', unit: 'є', sec: HERB, alias: ['перець'] },
  chili: { name: 'пластівці чилі', unit: 'є', sec: HERB, alias: ['чилі'] },
  teriyaki: { name: 'соус теріякі', unit: 'є', sec: HERB, alias: ['теріякі'] },
  soy: { name: 'соєвий соус', unit: 'є', sec: HERB, alias: ['соєв'] },
  tahini: { name: 'тахіні', unit: 'є', sec: HERB, alias: ['тахіні'] },
  sesame: { name: 'кунжут', unit: 'є', sec: HERB, alias: ['кунжут'] },
  dill: { name: 'кріп', unit: 'є', sec: HERB, alias: ['кріп'] },
  microgreens: { name: 'мікрозелень', unit: 'є', sec: HERB, alias: ['мікрозелен'] },
  chives: { name: 'цибуля-різанець', unit: 'є', sec: HERB, alias: ['різанец'] },
  greenonion: { name: 'зелена цибуля', unit: 'є', sec: HERB, alias: ['зелена цибул'] },
  mint: { name: 'м’ята', unit: 'є', sec: HERB, alias: ['м’ят', "м'ят"] },
  thyme: { name: 'чебрець', unit: 'є', sec: HERB, alias: ['чебрец'] },
  basil: { name: 'базилік', unit: 'є', sec: HERB, alias: ['базилік'] },
  parsley: { name: 'петрушка', unit: 'є', sec: HERB, alias: ['петрушк'] },
  // Added with the trial recipes.
  cottage: { name: 'кисломолочний сир', unit: 'г', sec: MILK, alias: ['кисломолоч'] },
  sourcream: { name: 'сметана', unit: 'г', sec: MILK, alias: ['сметан'] },
  milk: { name: 'молоко', unit: 'мл', sec: MILK, alias: ['молоко'] },
  tofu: { name: 'тофу', unit: 'г', sec: MILK, alias: ['тофу'] },
  chickenbreast: { name: 'куряче філе', unit: 'г', sec: MEAT, alias: ['куряче філе', 'філе кур', 'грудк'] },
  chickenmince: { name: 'курячий фарш', unit: 'г', sec: MEAT, alias: ['курячий фарш'] },
  turkey: { name: 'філе індички', unit: 'г', sec: MEAT, alias: ['індич'] },
  hake: { name: 'філе хека', unit: 'г', sec: MEAT, alias: ['хек'] },
  tuna: { name: 'тунець консервований', unit: 'г', sec: MEAT, alias: ['тунець', 'тунц'] },
  banana: { name: 'банан', unit: 'шт', sec: VEG, g: 120, alias: ['банан'] },
  bellpepper: { name: 'болгарський перець', unit: 'шт', sec: VEG, g: 150, alias: ['болгарськ', 'перець солодк'] },
  beet: { name: 'буряк', unit: 'шт', sec: VEG, g: 200, alias: ['буряк'] },
  cabbage: { name: 'капуста', unit: 'г', sec: VEG, alias: ['капуст'] },
  potato: { name: 'картопля', unit: 'шт', sec: VEG, g: 150, alias: ['картопл'] },
  eggplant: { name: 'баклажан', unit: 'шт', sec: VEG, g: 300, alias: ['баклажан'] },
  olives: { name: 'маслини', unit: 'г', sec: VEG, alias: ['маслин', 'оливки'] },
  greenbeans: { name: 'стручкова квасоля', unit: 'г', sec: VEG, alias: ['стручков'] },
  tomatocan: { name: 'томати у власному соку', unit: 'г', sec: VEG, alias: ['томати у власн', 'томати в соку'] },
  oats: { name: 'вівсяні пластівці', unit: 'г', sec: DRY, alias: ['вівсян'] },
  flour: { name: 'борошно', unit: 'г', sec: DRY, alias: ['борошн'] },
  walnut: { name: 'волоські горіхи', unit: 'г', sec: DRY, alias: ['горіх'] },
  buckwheat: { name: 'гречка', unit: 'г', sec: DRY, alias: ['гречк'] },
  bulgur: { name: 'булгур', unit: 'г', sec: DRY, alias: ['булгур'] },
  lentils: { name: 'червона сочевиця', unit: 'г', sec: DRY, alias: ['сочевиц'] },
  beans: { name: 'квасоля консервована', unit: 'г', sec: DRY, alias: ['квасол'] },
  lavash: { name: 'тонкий лаваш', unit: 'шт', sec: DRY, alias: ['лаваш'] },
  ricenoodles: { name: 'рисова локшина', unit: 'г', sec: DRY, alias: ['локшин'] },
  tomatopaste: { name: 'томатна паста', unit: 'є', sec: HERB, alias: ['томатна паста'] },
  paprika: { name: 'паприка', unit: 'є', sec: HERB, alias: ['паприк'] },
  turmeric: { name: 'куркума', unit: 'є', sec: HERB, alias: ['куркум'] },
  oregano: { name: 'орегано', unit: 'є', sec: HERB, alias: ['орегано'] },
  ginger: { name: 'імбир', unit: 'є', sec: HERB, alias: ['імбир'] },
  cinnamon: { name: 'кориця', unit: 'є', sec: HERB, alias: ['кориц'] },
  peanutbutter: { name: 'арахісова паста', unit: 'є', sec: HERB, alias: ['арахіс'] },
  // Added with the photo recipes (2026-11-29).
  mango: { name: 'манго', unit: 'шт', sec: VEG, g: 300, alias: ['манго'] },
  orange: { name: 'апельсин', unit: 'шт', sec: VEG, g: 200, alias: ['апельсин'] },
  lime: { name: 'лайм', unit: 'шт', sec: VEG, g: 60, alias: ['лайм'] },
  pear: { name: 'груша', unit: 'шт', sec: VEG, g: 180, alias: ['груш'] },
  shallot: { name: 'шалот', unit: 'шт', sec: VEG, g: 40, alias: ['шалот'] },
  mushrooms: { name: 'печериці', unit: 'г', sec: VEG, alias: ['печериц', 'гриб'] },
  stirfry: { name: 'овочі для стір-фраю', unit: 'г', sec: VEG, alias: ['стір-фра', 'овочева суміш'] },
  creamcheese: { name: 'вершковий сир', unit: 'г', sec: MILK, alias: ['вершковий сир', 'крем-чиз', 'філадельф'] },
  cream33: { name: 'вершки 33%', unit: 'мл', sec: MILK, alias: ['вершки 33', 'вершки 35'] },
  plantcream: { name: 'рослинні вершки', unit: 'мл', sec: MILK, alias: ['рослинні вершки'] },
  mascarpone: { name: 'маскарпоне', unit: 'г', sec: MILK, alias: ['маскарпоне'] },
  mozzarella: { name: 'моцарела', unit: 'г', sec: MILK, alias: ['моцарел'] },
  hardcheese: { name: 'твердий сир', unit: 'г', sec: MILK, alias: ['твердий сир', 'гауда', 'чедер'] },
  kefir: { name: 'кефір', unit: 'мл', sec: MILK, alias: ['кефір', 'маслянк'] },
  beef: { name: 'яловичина', unit: 'г', sec: MEAT, alias: ['яловичин'] },
  beefribs: { name: 'яловичі ребра', unit: 'г', sec: MEAT, alias: ['ребр'] },
  trout: { name: 'філе форелі', unit: 'г', sec: MEAT, alias: ['форел'] },
  smokedtrout: { name: 'слабосолена форель', unit: 'г', sec: MEAT, alias: ['слабосолен'] },
  tunasteak: { name: 'стейк тунця', unit: 'г', sec: MEAT, alias: ['стейк тунц'] },
  turkeyham: { name: 'шинка з індички', unit: 'г', sec: MEAT, alias: ['шинк'] },
  semolina: { name: 'манка', unit: 'г', sec: DRY, alias: ['манк'] },
  poppy: { name: 'мак', unit: 'г', sec: DRY, alias: ['мак'] },
  chocolate: { name: 'темний шоколад', unit: 'г', sec: DRY, alias: ['шоколад'] },
  cocoa: { name: 'какао', unit: 'г', sec: DRY, alias: ['какао'] },
  pistachiopaste: { name: 'фісташкова паста', unit: 'г', sec: DRY, alias: ['фісташкова паста'] },
  pistachioflour: { name: 'фісташкове борошно', unit: 'г', sec: DRY, alias: ['фісташкове борошно'] },
  driedraspberry: { name: 'ліофілізована малина', unit: 'г', sec: DRY, alias: ['ліофіліз'] },
  coconutflakes: { name: 'кокосова стружка', unit: 'г', sec: DRY, alias: ['кокосова стружка'] },
  tapioca: { name: 'тапіоковий крохмаль', unit: 'г', sec: DRY, alias: ['тапіок'] },
  ricefloursticky: { name: 'борошно з клейкого рису', unit: 'г', sec: DRY, alias: ['клейкого рису'] },
  riceflour: { name: 'рисове борошно', unit: 'г', sec: DRY, alias: ['рисове борошно'] },
  puffpastry: { name: 'листкове тісто', unit: 'г', sec: DRY, alias: ['листкове'] },
  breadcrumbs: { name: 'панірувальні сухарі', unit: 'г', sec: DRY, alias: ['сухар'] },
  cornflakes: { name: 'кукурудзяні пластівці', unit: 'г', sec: DRY, alias: ['кукурудзяні пластівці'] },
  udon: { name: 'локшина удон', unit: 'г', sec: DRY, alias: ['удон'] },
  tortilla: { name: 'кукурудзяні тортильї', unit: 'шт', sec: DRY, g: 40, alias: ['тортиль'] },
  coconutmilk: { name: 'кокосове молоко', unit: 'мл', sec: DRY, alias: ['кокосове молоко'] },
  orangejuice: { name: 'апельсиновий сік', unit: 'мл', sec: DRY, alias: ['апельсиновий сік'] },
  mayo: { name: 'майонез', unit: 'г', sec: HERB, alias: ['майонез'] },
  sugar: { name: 'цукор', unit: 'є', sec: HERB, alias: ['цукор'] },
  cornstarch: { name: 'крохмаль', unit: 'є', sec: HERB, alias: ['крохмал'] },
  bakingpowder: { name: 'розпушувач', unit: 'є', sec: HERB, alias: ['розпушувач'] },
  soda: { name: 'харчова сода', unit: 'є', sec: HERB, alias: ['сода'] },
  vanilla: { name: 'ваніль', unit: 'є', sec: HERB, alias: ['ваніл'] },
  yeast: { name: 'сухі дріжджі', unit: 'є', sec: HERB, alias: ['дріжджі'] },
  cilantro: { name: 'кінза', unit: 'є', sec: HERB, alias: ['кінз'] },
  chiliOil: { name: 'олія чилі', unit: 'є', sec: HERB, alias: ['олія чилі'] },
  hotsauce: { name: 'гострий соус', unit: 'є', sec: HERB, alias: ['гострий соус', 'шрірач'] },
  oyster: { name: 'устричний соус', unit: 'є', sec: HERB, alias: ['устрич'] },
  fishsauce: { name: 'рибний соус', unit: 'є', sec: HERB, alias: ['рибний соус'] },
  curry: { name: 'паста карі', unit: 'є', sec: HERB, alias: ['карі'] },
  doubanjiang: { name: 'гостра бобова паста', unit: 'є', sec: HERB, alias: ['бобова паста', 'доубаньцзян'] },
  caesar: { name: 'соус цезар', unit: 'є', sec: HERB, alias: ['цезар'] },
  mushroomsauce: { name: 'грибний соус', unit: 'є', sec: HERB, alias: ['грибний соус'] },
  maple: { name: 'кленовий сироп', unit: 'є', sec: HERB, alias: ['кленов'] },
  rum: { name: 'ром або куантро', unit: 'є', sec: HERB, alias: ['ром', 'куантро'] },
  vinegar: { name: 'яблучний оцет', unit: 'є', sec: HERB, alias: ['оцет'] },
  spices: { name: 'спеції', unit: 'є', sec: HERB, alias: ['спеції', 'кмин'] },
  herbs: { name: 'сушені трави', unit: 'є', sec: HERB, alias: ['італійські трави', 'сушені трави'] },
  spirulina: { name: 'блакитна спіруліна', unit: 'є', sec: HERB, alias: ['спіруліна'] },
  sesameoil: { name: 'кунжутна олія', unit: 'є', sec: HERB, alias: ['кунжутна олія'] },
};

// What each dish takes, as cooked by the photo recipe (all its portions), line by line in the order of its ingredients.
// A staple ('є') is only checked for being at home and costs a few hryvnias; its number is the grams that count for calories.
const NEEDS: Record<string, [string, number][]> = {
  ...NEW_NEEDS,
  salat: [['shrimp', 200], ['avocado', 1], ['tomato', 1], ['lettuce', 50], ['oil', 3], ['mustard', 15], ['lemon', 0], ['honey', 7], ['salt', 0], ['pepper', 0], ['dill', 0]],
  tost: [['avocado', 1], ['bread', 80], ['lemon', 0], ['cherry', 75], ['salt', 0], ['chili', 0], ['oil', 5]],
  omlet: [['egg', 3], ['spinach', 40], ['feta', 30], ['cherry', 75], ['butter', 5], ['chives', 0], ['salt', 0], ['pepper', 0]],
  yogurt: [['yogurt', 200], ['raspberry', 50], ['blueberry', 50], ['strawberry', 4], ['granola', 30], ['honey', 7], ['mint', 0]],
  soup: [['pumpkin', 600], ['onion', 1], ['garlic', 2], ['broth', 700], ['cream', 100], ['pumpkinseeds', 20], ['thyme', 0], ['oil', 10], ['salt', 0]],
  teriyaki: [['chicken', 400], ['rice', 150], ['broccoli', 250], ['teriyaki', 60], ['garlic', 2], ['greenonion', 0], ['sesame', 5], ['oil', 15]],
  bowl: [['salmon', 300], ['quinoa', 120], ['avocado', 1], ['cucumber', 1], ['edamame', 80], ['radish', 4], ['soy', 30], ['sesame', 5], ['oil', 10], ['salt', 0]],
  pasta: [['spaghetti', 180], ['cherry', 300], ['garlic', 2], ['oil', 25], ['basil', 0], ['parmesan', 20], ['salt', 0]],
  nut: [['sweetpotato', 1], ['carrot', 2], ['zucchini', 1], ['redonion', 1], ['chickpeas', 240], ['tahini', 30], ['oil', 25], ['lemon', 0], ['parsley', 0], ['paprika', 0]],
  syrnyky: [['cottage', 250], ['egg', 1], ['flour', 40], ['sugar', 12], ['salt', 0], ['oil', 10], ['sourcream', 40], ['blueberry', 40]],
  oatmeal: [['oats', 60], ['milk', 200], ['banana', 1], ['walnut', 15], ['cinnamon', 0], ['salt', 0]],
  shakshuka: [['egg', 4], ['tomato', 3], ['bellpepper', 1], ['onion', 1], ['garlic', 2], ['paprika', 0], ['oil', 15], ['parsley', 0], ['salt', 0]],
  smoothie: [['banana', 1], ['raspberry', 100], ['yogurt', 150], ['granola', 20], ['honey', 7]],
  pancakes: [['banana', 2], ['egg', 2], ['oats', 80], ['milk', 100], ['oil', 5], ['strawberry', 7]],
  borshch: [['beet', 2], ['cabbage', 300], ['potato', 3], ['carrot', 1], ['onion', 1], ['beans', 200], ['tomatopaste', 30], ['garlic', 2], ['sourcream', 80], ['dill', 0], ['oil', 20], ['lemon', 0], ['salt', 0]],
  lentilsoup: [['lentils', 200], ['carrot', 1], ['onion', 1], ['garlic', 2], ['broth', 1000], ['turmeric', 0], ['lemon', 0], ['oil', 15], ['chili', 0], ['salt', 0]],
  greek: [['tomato', 2], ['cucumber', 1], ['bellpepper', 1], ['redonion', 0.5], ['feta', 150], ['olives', 50], ['oil', 25], ['oregano', 0], ['salt', 0]],
  tunasalad: [['tuna', 160], ['egg', 2], ['lettuce', 100], ['cherry', 150], ['cucumber', 1], ['oil', 15], ['mustard', 5], ['salt', 0], ['pepper', 0]],
  chickenbuck: [['chickenbreast', 300], ['buckwheat', 160], ['carrot', 1], ['onion', 1], ['oil', 15], ['salt', 0], ['pepper', 0]],
  wrap: [['lavash', 2], ['chickenbreast', 250], ['tomato', 1], ['cucumber', 1], ['lettuce', 50], ['yogurt', 60], ['garlic', 1], ['oil', 10], ['paprika', 0]],
  bulgur: [['bulgur', 150], ['zucchini', 1], ['bellpepper', 1], ['carrot', 1], ['onion', 1], ['oil', 15], ['parsley', 0], ['salt', 0]],
  hake: [['hake', 400], ['potato', 3], ['broccoli', 200], ['lemon', 0], ['oil', 15], ['thyme', 0], ['salt', 0]],
  turkey: [['turkey', 400], ['broccoli', 300], ['garlic', 2], ['soy', 30], ['sesame', 5], ['oil', 15]],
  tofu: [['tofu', 300], ['rice', 150], ['bellpepper', 1], ['broccoli', 200], ['soy', 30], ['ginger', 0], ['sesame', 5], ['oil', 15]],
  peppers: [['bellpepper', 6], ['chickenmince', 300], ['rice', 100], ['carrot', 1], ['onion', 1], ['tomatopaste', 30], ['sourcream', 60], ['salt', 0]],
  ragout: [['potato', 3], ['zucchini', 1], ['eggplant', 1], ['bellpepper', 1], ['carrot', 1], ['onion', 1], ['tomato', 2], ['oil', 25], ['salt', 0]],
  meatballs: [['chickenmince', 500], ['egg', 1], ['onion', 1], ['tomatocan', 400], ['garlic', 2], ['basil', 0], ['oil', 15], ['salt', 0]],
  salmonpotato: [['salmon', 300], ['potato', 4], ['greenbeans', 200], ['lemon', 0], ['dill', 0], ['oil', 15], ['salt', 0]],
  noodles: [['ricenoodles', 160], ['peanutbutter', 30], ['carrot', 1], ['cucumber', 1], ['soy', 30], ['honey', 7], ['greenonion', 0]],
  chickpeasalad: [['chickpeas', 240], ['spinach', 80], ['bellpepper', 1], ['feta', 80], ['lemon', 0], ['oil', 15], ['salt', 0]],
  salmonmango: [['salmon', 300], ['soy', 45], ['honey', 40], ['garlic', 3], ['orange', 1], ['mango', 2], ['bellpepper', 1], ['redonion', 0.5], ['chili', 0], ['cilantro', 0], ['lime', 2], ['oil', 5], ['salt', 0]],
  eggplanttofu: [['eggplant', 3], ['tofu', 400], ['oil', 60], ['chili', 0], ['ginger', 0], ['garlic', 4], ['doubanjiang', 30], ['spices', 0], ['sugar', 2], ['soy', 30], ['greenonion', 0]],
  carrotrings: [['carrot', 5], ['tapioca', 300], ['chiliOil', 20], ['soy', 15], ['greenonion', 0], ['sesame', 5]],
  crepes: [['egg', 2], ['sugar', 110], ['salt', 0], ['milk', 380], ['flour', 110], ['butter', 70], ['rum', 0], ['orange', 1], ['orangejuice', 150], ['cream33', 150], ['mascarpone', 70]],
  shortribs: [['beefribs', 1100], ['salt', 0], ['oil', 15], ['shallot', 2], ['garlic', 6], ['ginger', 0], ['curry', 30], ['broth', 750], ['sugar', 12], ['soy', 15], ['fishsauce', 0], ['coconutmilk', 200], ['lime', 2], ['rice', 250], ['greenonion', 0]],
  syrvanilla: [['cottage', 440], ['creamcheese', 40], ['egg', 2], ['semolina', 25], ['sugar', 30], ['salt', 0], ['vanilla', 0], ['oil', 20]],
  syrchoc: [['cottage', 440], ['creamcheese', 40], ['egg', 2], ['semolina', 25], ['sugar', 30], ['salt', 0], ['chocolate', 100], ['oil', 20]],
  syrlemon: [['cottage', 440], ['creamcheese', 40], ['egg', 2], ['semolina', 25], ['sugar', 30], ['salt', 0], ['poppy', 25], ['lemon', 0], ['oil', 20]],
  syrpist: [['cottage', 440], ['creamcheese', 40], ['egg', 2], ['semolina', 25], ['sugar', 30], ['salt', 0], ['pistachioflour', 35], ['pistachiopaste', 65], ['oil', 20]],
  pankamer: [['milk', 370], ['egg', 1], ['flour', 300], ['sugar', 60], ['salt', 0], ['soda', 0], ['bakingpowder', 0], ['butter', 20], ['maple', 30]],
  pankjapan: [['egg', 2], ['milk', 15], ['vanilla', 0], ['flour', 30], ['bakingpowder', 0], ['sugar', 30]],
  udon: [['beef', 500], ['sesameoil', 75], ['soda', 0], ['pepper', 0], ['oyster', 45], ['soy', 60], ['sugar', 10], ['onion', 1], ['garlic', 3], ['stirfry', 300], ['udon', 800], ['ginger', 0]],
  tuna: [['tunasteak', 330], ['oil', 20], ['soy', 22], ['sesame', 30], ['lettuce', 100], ['lemon', 0], ['cherry', 60], ['cucumber', 0.5], ['mustard', 3], ['salt', 0]],
  pita: [['flour', 330], ['salt', 0], ['oil', 45], ['chickenbreast', 400], ['egg', 1], ['breadcrumbs', 80], ['paprika', 0], ['lettuce', 80], ['tomato', 2], ['yogurt', 100]],
  alfredo: [['spaghetti', 225], ['salt', 0], ['butter', 115], ['flour', 12], ['cream33', 360], ['parmesan', 100], ['pepper', 0], ['herbs', 0], ['parsley', 0]],
  tomatopasta: [['spaghetti', 250], ['cherry', 300], ['redonion', 1], ['garlic', 3], ['spinach', 100], ['plantcream', 200], ['broth', 500], ['oil', 25], ['herbs', 0], ['chili', 0], ['salt', 0]],
  troutbake: [['trout', 200], ['broccoli', 200], ['cherry', 140], ['mozzarella', 80], ['cream', 200], ['hardcheese', 80], ['egg', 3], ['salt', 0]],
  tatin: [['puffpastry', 250], ['pear', 5], ['sugar', 36], ['cinnamon', 0], ['butter', 40]],
  poppybuns: [['milk', 260], ['sugar', 260], ['yeast', 0], ['flour', 480], ['salt', 0], ['butter', 130], ['egg', 2], ['poppy', 400], ['cornstarch', 15], ['chocolate', 100], ['cream33', 50]],
  pizzacaesar: [['chickenmince', 450], ['egg', 1], ['cottage', 90], ['salt', 0], ['lettuce', 120], ['cherry', 90], ['hardcheese', 20], ['caesar', 40]],
  pizzamush: [['cottage', 180], ['egg', 1], ['riceflour', 25], ['salt', 0], ['bakingpowder', 0], ['turkeyham', 60], ['mushrooms', 60], ['mozzarella', 50], ['mushroomsauce', 30]],
  pizzaphila: [['zucchini', 1.5], ['egg', 2], ['flour', 35], ['salt', 0], ['smokedtrout', 50], ['creamcheese', 50], ['mozzarella', 50], ['sesame', 5]],
  chococheese: [['creamcheese', 500], ['sugar', 100], ['egg', 3], ['cream33', 350], ['cornstarch', 15], ['cocoa', 35]],
  mochi: [['ricefloursticky', 115], ['cornstarch', 30], ['sugar', 125], ['milk', 185], ['butter', 16], ['blueberry', 250], ['lemon', 0], ['cream33', 250]],
  tortillasoup: [['chickenbreast', 500], ['onion', 1], ['carrot', 2], ['bellpepper', 1], ['garlic', 3], ['tomatocan', 400], ['broth', 1000], ['spices', 0], ['oil', 15], ['rice', 150], ['tortilla', 2], ['lime', 1], ['sourcream', 60], ['cilantro', 0]],
  cookies: [['butter', 170], ['sugar', 200], ['egg', 2], ['vanilla', 0], ['flour', 250], ['soda', 0], ['salt', 0], ['chocolate', 200]],
  syrberry: [['cottage', 440], ['creamcheese', 40], ['egg', 2], ['semolina', 25], ['sugar', 30], ['salt', 0], ['driedraspberry', 25], ['oil', 20]],
  syrblue: [['cottage', 440], ['creamcheese', 40], ['egg', 2], ['semolina', 25], ['sugar', 30], ['salt', 0], ['spirulina', 0], ['coconutflakes', 25], ['oil', 20]],
  tenders: [['chickenbreast', 680], ['kefir', 330], ['cornflakes', 120], ['flour', 100], ['egg', 2], ['hotsauce', 30], ['honey', 120], ['garlic', 4], ['butter', 15], ['mayo', 120], ['vinegar', 0], ['spices', 0], ['oil', 60]],
};

export const needsOf = (recipe: string): [string, number][] => NEEDS[recipe] ?? byId(recipe)?.needs ?? [];

// One thing at home. A product the catalog doesn't know has no `key` and is only listed.
export type FridgeItem = {
  id: string;
  key?: string;
  name: string;
  qty: number; // ignored for 'є'
  unit: Unit;
  expires?: string; // yyyy-mm-dd
  price?: number; // later: what it cost, for the week's budget
};

// `from`: the recipe it was added for with «В список покупок»; such items survive a recount of the list.
// `note`: a few words typed by the person («без лактози»). `from` is 'shared' for products that came by a link.
// `doneAt`: when it was ticked, so this week's bought items stay on the list as bought.
export type ShopItem = { id: string; key?: string; name: string; qty: number; unit: Unit; sec: Section; done: boolean; from?: string; doneAt?: number; note?: string };

// The longest alias that appears in the name wins, so "червона цибуля" beats "цибуля".
export function guessKey(name: string) {
  const n = name.toLowerCase();
  let best: string | undefined;
  let len = 0;
  for (const [key, x] of Object.entries(INGREDIENTS)) {
    for (const a of [x.name, ...(x.alias ?? [])]) {
      if (a.length > len && n.includes(a)) {
        best = key;
        len = a.length;
      }
    }
  }
  return best;
}

// Converts between grams and pieces through the weight of one piece; null when it can't.
export function convert(qty: number, from: Unit, to: Unit, key?: string): number | null {
  if (from === to) return qty;
  const g = key ? INGREDIENTS[key]?.g : undefined;
  if (from === 'г' && to === 'шт' && g) return qty / g;
  if (from === 'шт' && to === 'г' && g) return qty * g;
  if ((from === 'г' && to === 'мл') || (from === 'мл' && to === 'г')) return qty;
  return null;
}

// How much of an ingredient is at home, in the catalog's unit (1 for a staple that is there).
// An ingredient line of a recipe that is already at home in the amount the recipe takes
// (for a staple: that it is at home at all). Lines the catalog can't match are never marked.
export function enoughAtHome(recipe: string, line: string, fridge: FridgeItem[]) {
  const key = guessKey(line);
  if (!key || !INGREDIENTS[key]) return false;
  const need = needsOf(recipe).filter(([x]) => x === key).reduce((a, [, n]) => a + n, 0);
  if (!needsOf(recipe).some(([x]) => x === key)) return false;
  const have = haveOf(fridge, key);
  return INGREDIENTS[key].unit === 'є' || need <= 0 ? have > 0 : have >= need - 0.01;
}

export function haveOf(fridge: FridgeItem[], key: string) {
  const ing = INGREDIENTS[key];
  let sum = 0;
  for (const f of fridge) {
    if (f.key !== key) continue;
    if (ing.unit === 'є') return 1;
    sum += convert(f.qty, f.unit, ing.unit, key) ?? 0;
  }
  return sum;
}

const dayIndex = (d = new Date()) => (d.getDay() + 6) % 7;
export const slotId = (p: PlanItem) => `${p.day}|${p.meal}`;

// Meals still to cook: not marked cooked and, for this week, not on a day that has passed.
export function mealsAhead(plan: PlanItem[], cooked: string[], thisWeek: boolean) {
  const today = dayIndex();
  return plan.filter((p) => !cooked.includes(slotId(p)) && (!thisWeek || DAYS.indexOf(p.day) >= today) && byId(p.recipe));
}

export function needOf(meals: PlanItem[]) {
  const need: Record<string, number> = {};
  for (const m of meals) for (const [key, n] of [...needsOf(m.recipe), ...(m.add ?? [])]) need[key] = (need[key] ?? 0) + n;
  return need;
}

const roundUp = (n: number, unit: Unit) => (unit === 'шт' ? Math.ceil(n - 0.01) : unit === 'є' ? 0 : Math.ceil(n / 10) * 10);

// The shopping list: what the meals need minus what is at home (and minus what the meals before them use up).
export function buildList(need: Record<string, number>, have: (key: string) => number): Omit<ShopItem, 'id' | 'done'>[] {
  const out: Omit<ShopItem, 'id' | 'done'>[] = [];
  for (const [key, n] of Object.entries(need)) {
    const ing = INGREDIENTS[key];
    const h = have(key);
    if (ing.unit === 'є') {
      if (h <= 0) out.push({ key, name: ing.name, qty: 0, unit: 'є', sec: ing.sec });
      continue;
    }
    const left = n - h;
    if (left > 0.01) out.push({ key, name: ing.name, qty: roundUp(left, ing.unit), unit: ing.unit, sec: ing.sec });
  }
  return out.sort((a, b) => SECTIONS.indexOf(a.sec) - SECTIONS.indexOf(b.sec) || a.name.localeCompare(b.name, 'uk'));
}

// Takes what a dish uses out of the fridge, soonest-to-expire first. Staples stay; anything used up disappears.
export function takeOut(fridge: FridgeItem[], recipe: string, add: [string, number][] = []): FridgeItem[] {
  const next = fridge.map((f) => ({ ...f }));
  const order = [...next].sort((a, b) => (a.expires ?? '9999').localeCompare(b.expires ?? '9999'));
  for (const [key, n] of [...needsOf(recipe), ...add]) {
    const ing = INGREDIENTS[key];
    if (!ing || ing.unit === 'є') continue;
    let left = n;
    for (const f of order) {
      if (left <= 0) break;
      if (f.key !== key) continue;
      const inMine = convert(left, ing.unit, f.unit, key);
      if (inMine === null) continue;
      const take = Math.min(f.qty, inMine);
      f.qty -= take;
      left -= convert(take, f.unit, ing.unit, key) ?? take;
    }
  }
  return next.filter((f) => f.unit === 'є' || f.qty > 0.01);
}

export const fmtQty = (qty: number, unit: Unit) => {
  if (unit === 'є') return '';
  const n = unit === 'шт' ? Math.round(qty * 2) / 2 : Math.round(qty);
  return `${String(n).replace('.5', '½').replace(/^0½/, '½')} ${unit}`;
};

// "прострочено", "сьогодні", "завтра", "ще 5 дн."; `soon` when two days or less are left.
export function expiryLabel(expires?: string, now = new Date()) {
  if (!expires) return null;
  const [y, m, d] = expires.split('-').map(Number);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((new Date(y, m - 1, d).getTime() - today.getTime()) / 86400000);
  const text = days < 0 ? 'прострочено' : days === 0 ? 'до сьогодні' : days === 1 ? 'до завтра' : `ще ${days} дн.`;
  return { days, text, soon: days <= 2 };
}
