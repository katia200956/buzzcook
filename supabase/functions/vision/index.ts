
import Anthropic from 'npm:@anthropic-ai/sdk';

// Buzzcook "vision": reads one photo with Claude and returns JSON.
//   kind "receipt": the food lines of a shop receipt, as products for the fridge.
//   kind "dish":    a rough calorie and macro estimate of a plate of food (a draft the person corrects).
//   kind "menu":    no photo: a rough calorie and macro estimate for dishes named on a restaurant menu.
//   kind "bill":    a photo of a restaurant bill: what was eaten, each line with a rough estimate.
//   kind "verify":  does the photo really show the dish the person just cooked? Only a yes counts the
//                   dish in the app. Runs on the cheap Haiku model (about $0.0003 a photo).
//
// Deploy: Supabase → Edge Functions → Deploy a new function → name it "vision" → paste this file.
// Then turn OFF "Verify JWT" for it (the app calls it with the publishable key), and add the secret
// ANTHROPIC_API_KEY in Edge Functions → Secrets. The key never goes into the app.
const client = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY') });
const MODEL = 'claude-opus-5-5';
const VERIFY_MODEL = 'claude-haiku-5-5';
const MAX_IMAGE = 5_000_000; // base64 characters; the API takes images up to 5 MB

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const RECEIPT = {
  type: 'object',
  additionalProperties: false,
  required: ['items'],
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['line', 'name', 'match', 'qty', 'unit', 'food'],
        properties: {
          line: { type: 'string', description: 'the receipt line as printed' },
          name: { type: 'string', description: 'plain Ukrainian product name, lowercase, no brand or percent, e.g. "грецький йогурт"' },
          match: { type: 'string', description: 'the closest name from the known list, or "" if none fits' },
          qty: { type: 'number', description: 'amount bought in the unit below; pack weight times count when the pack size is printed' },
          unit: { type: 'string', enum: ['г', 'мл', 'шт'] },
          food: { type: 'boolean', description: 'false for bags, household goods, deposits, discounts' },
        },
      },
    },
  },
};

const DISH = {
  type: 'object',
  additionalProperties: false,
  required: ['food', 'name', 'grams', 'kcal', 'p', 'f', 'c', 'sure', 'note'],
  properties: {
    food: { type: 'boolean', description: 'false if the photo shows no food' },
    name: { type: 'string', description: 'short Ukrainian dish name, lowercase' },
    grams: { type: 'number', description: 'estimated weight of everything on the plate' },
    kcal: { type: 'number' },
    p: { type: 'number', description: 'protein, g' },
    f: { type: 'number', description: 'fat, g' },
    c: { type: 'number', description: 'carbs, g' },
    sure: { type: 'string', enum: ['low', 'medium', 'high'] },
    note: { type: 'string', description: 'one short Ukrainian sentence on what could change the number, e.g. hidden oil or sauce' },
  },
};

// What a person ate in a restaurant: one line per dish, each a rough estimate they can correct.
const MEAL = {
  type: 'object',
  additionalProperties: false,
  required: ['items'],
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'match', 'qty', 'grams', 'kcal', 'p', 'f', 'c', 'price'],
        properties: {
          name: { type: 'string', description: 'the dish name, in Ukrainian as on the menu or the bill' },
          match: { type: 'string', description: 'the exact name from the given menu list this line is, or "" if none fits' },
          qty: { type: 'number', description: 'how many servings of this line were ordered, 1 for a menu line' },
          grams: { type: 'number', description: 'weight of one serving; use the stated weight when given' },
          kcal: { type: 'number' },
          p: { type: 'number', description: 'protein, g' },
          f: { type: 'number', description: 'fat, g' },
          c: { type: 'number', description: 'carbs, g' },
          price: { type: 'number', description: 'price in UAH from the bill for the whole line, 0 if not printed' },
        },
      },
    },
  },
};

const VERIFY = {
  type: 'object',
  additionalProperties: false,
  required: ['food', 'match', 'note'],
  properties: {
    food: { type: 'boolean', description: 'true if the photo shows real food (not a screen, a drawing or a stock photo)' },
    match: { type: 'boolean', description: 'true if the food could be the named dish, home-made and imperfect is fine' },
    note: { type: 'string', description: 'one short friendly Ukrainian sentence for the person, lowercase' },
  },
};

function ask(kind: 'receipt' | 'dish' | 'verify' | 'menu' | 'bill', known: string[], dish = '') {
  if (kind === 'menu')
    return (
      'These are dishes from a restaurant menu in Ukraine, one per line, some with the serving weight. ' +
      'For each line, in the same order, estimate one serving as a restaurant would serve it: weight (keep the stated one), ' +
      'calories, protein, fat and carbs. Restaurant food has more oil, butter and sauce than home cooking. ' +
      'Copy each name into both name and match exactly as given, price is 0.\n' + known.join('\n')
    );
  if (kind === 'bill')
    return (
      'This is a photo of a bill or receipt from a restaurant or cafe in Ukraine. List every food and drink line that was ordered ' +
      '(skip service charge, tips, discounts, totals). If a line was ordered several times, put the count into qty and give weight, calories and macros for all of them together. ' +
      'For each, estimate weight, calories, protein, fat and carbs as a restaurant would serve it, and copy the price of the line. ' +
      `If the line is one of the dishes of this place, put its exact name into match: ${known.join('; ') || '(no menu known)'}.`
    );
  if (kind === 'verify')
    return (
      `The person says they just cooked "${dish}" at home and took this photo. ` +
      'Decide if the photo shows real food that could be this dish. Home cooking looks imperfect, a different plate, ' +
      'portion or garnish is fine. Say no for photos of a screen, a printed picture, an obvious stock or restaurant photo, ' +
      'an empty plate, or clearly a different dish. Write note in Ukrainian.'
    );
  if (kind === 'receipt')
    return (
      'This is a photo of a shop receipt, most likely Ukrainian with abbreviated product names. ' +
      'List every purchased line. Expand abbreviations into a normal product name. ' +
      'Read the pack size from the line when it is printed (280Г, 0,5Л, 1КГ) and multiply by the count; ' +
      'for loose goods sold by weight use the weight; otherwise count pieces. ' +
      `Known ingredient names to match against: ${known.join(', ')}.`
    );
  return (
    'Estimate the calories and macros of the food in this photo, as served. ' +
    'Judge the portion from the plate and cutlery size. Be honest about uncertainty in "sure" and "note". ' +
    'Write name and note in Ukrainian.'
  );
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);

  let body: { kind?: string; image?: string; known?: string[]; dish?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad json' }, 400);
  }
  const kind = body.kind === 'receipt' || body.kind === 'dish' || body.kind === 'verify' || body.kind === 'menu' || body.kind === 'bill' ? body.kind : null;
  const dish = typeof body.dish === 'string' ? body.dish.slice(0, 80) : '';
  const image = typeof body.image === 'string' ? body.image : '';
  if (!kind || (!image && kind !== 'menu')) return json({ error: 'need kind and image' }, 400);
  if (image.length > MAX_IMAGE) return json({ error: 'image too large' }, 413);
  const known = (Array.isArray(body.known) ? body.known : []).filter((x) => typeof x === 'string').slice(0, 300).map((x) => x.slice(0, 160));
  if (kind === 'menu' && !known.length) return json({ items: [] });

  const request = {
    model: kind === 'verify' ? VERIFY_MODEL : MODEL,
    max_tokens: kind === 'verify' ? 2000 : 8000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: kind === 'receipt' ? RECEIPT : kind === 'verify' ? VERIFY : kind === 'menu' || kind === 'bill' ? MEAL : DISH } },
    messages: [
      {
        role: 'user',
        content: [
          ...(kind === 'menu' ? [] : [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } }]),
          { type: 'text', text: ask(kind, known, dish) },
        ],
      },
    ],
  };

  try {
    let res;
    if (kind === 'verify') res = await client.messages.create(request as any); // Haiku has no server-side fallback
    else try {
      // If a safety check declines, Anthropic retries on its recommended fallback model.
      res = await client.beta.messages.create({ ...request, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } as any);
    } catch (e) {
      // Accounts without the fallback beta get a 400: ask again without it.
      if (!(e instanceof Anthropic.BadRequestError)) throw e;
      console.warn('retrying without fallbacks:', e.message);
      res = await client.messages.create(request as any);
    }
    if (res.stop_reason === 'refusal') return json({ error: 'declined' }, 422);
    const text = res.content.find((b: any) => b.type === 'text') as { text: string } | undefined;
    if (!text) return json({ error: 'no answer' }, 502);
    return json(JSON.parse(text.text));
  } catch (e) {
    console.error(e);
    // Status and message only (never the key), so a failed call can be diagnosed from the app side.
    const status = e instanceof Anthropic.APIError ? e.status : undefined;
    return json({ error: 'claude failed', status, detail: e instanceof Error ? e.message.slice(0, 300) : String(e) }, 502);
  }
});
