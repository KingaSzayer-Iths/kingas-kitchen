interface CategoryOption {
  readonly id: string;
  readonly slug: string;
  readonly value: string;
  readonly name: string;
}

export type LegacySubcategory = CategoryOption & (
  | { readonly kind: 'alias' | 'narrow'; readonly target: string }
  | { readonly kind: 'separate' }
);

export interface CategoryInfo extends CategoryOption {
  readonly description: string;
  readonly imageUrl?: string;
  readonly subcategoryOptions: readonly CategoryOption[];
  readonly legacySubcategories: readonly LegacySubcategory[];
}

// Etiketten kan översättas utan att sparvärdet eller länken ändras.
function option<const Value extends string>(id: string, value: Value, name: string = value, slug = id) {
  return { id, slug, value, name };
}

function category<const Value extends string>(
  id: string,
  value: Value,
  description: string,
  imageUrl: string | undefined,
  subcategoryOptions: readonly CategoryOption[],
  legacySubcategories: readonly LegacySubcategory[] = [],
) {
  return { ...option(id, value), description, imageUrl, subcategoryOptions, legacySubcategories };
}

export const CATEGORIES = [
  category('forratter', 'Förrätter', 'Smakrika aptitretare, från kalla snittar till varma pajer och toast.',
    'https://images.unsplash.com/photo-1541529086526-db283c563270?auto=format&fit=crop&w=800&q=80', [
      option('kalla-forratter', 'Kalla förrätter'),
      option('varma-forratter', 'Varma förrätter'),
      option('fisk-och-skaldjur', 'Fisk & skaldjur'),
      option('vegetariska-forratter', 'Vegetariska förrätter'),
      option('toast-och-bruschetta', 'Toast & bruschetta'),
    ], [
      { ...option('kalla', 'Kalla'), kind: 'alias', target: 'kalla-forratter' },
      { ...option('varma', 'Varma'), kind: 'alias', target: 'varma-forratter' },
    ]),
  category('tilltugg-och-plockmat', 'Tilltugg & plockmat', 'Små rätter att bjuda på, från snittar och tapas till dippar och minipajer.',
    undefined, [
      option('snittar', 'Snittar'),
      option('smordegsbakelser', 'Smördegsbakelser'),
      option('tapas', 'Tapas'),
      option('snacks', 'Snacks'),
      option('roror-och-dippar', 'Röror & dippar'),
      option('minipajer', 'Minipajer'),
    ]),
  category('huvudratter', 'Huvudrätter', 'Mättande favoriter med kyckling, fisk, kött, pasta och vegetariskt.',
    '/images/recipes/kramig-kycklingpasta.webp', [
      option('kott', 'Kött'),
      option('kyckling-och-fagel', 'Kyckling & fågel'),
      option('fisk-och-skaldjur', 'Fisk & skaldjur'),
      option('pasta', 'Pasta'),
      option('ris-och-risotto', 'Ris & risotto'),
      option('gratanger', 'Gratänger'),
      option('matpajer', 'Matpajer'),
      option('pizza', 'Pizza'),
    ], [
      { ...option('kyckling', 'Kyckling'), kind: 'narrow', target: 'kyckling-och-fagel' },
      { ...option('fisk', 'Fisk'), kind: 'narrow', target: 'fisk-och-skaldjur' },
      { ...option('notkott', 'Nötkött'), kind: 'narrow', target: 'kott' },
      { ...option('flaskkott', 'Fläskkött'), kind: 'narrow', target: 'kott' },
      { ...option('vegetariskt', 'Vegetariskt'), kind: 'separate' },
    ]),
  category('vegetariskt', 'Vegetariskt', 'Gröna rätter med grönsaker, baljväxter, pasta och ost.',
    undefined, [
      option('vegetariska-huvudratter', 'Vegetariska huvudrätter'),
      option('gronsaksratter', 'Grönsaksrätter'),
      option('halloumi-och-ost', 'Halloumi & ost'),
      option('bonor-och-linser', 'Bönor & linser'),
      option('vegetarisk-pasta', 'Vegetarisk pasta'),
    ]),
  category('grytor', 'Grytor', 'Långkok och mustiga grytor som blir ännu godare dagen efter.',
    'https://images.unsplash.com/photo-1547928576-a4a33237cbc3?auto=format&fit=crop&w=800&q=80', [
      option('kottgrytor', 'Köttgrytor'),
      option('kycklinggrytor', 'Kycklinggrytor'),
      option('fiskgrytor', 'Fiskgrytor'),
      option('vegetariska-grytor', 'Vegetariska grytor'),
    ], [
      { ...option('kott', 'Kött'), kind: 'alias', target: 'kottgrytor' },
      { ...option('fisk', 'Fisk'), kind: 'alias', target: 'fiskgrytor' },
      { ...option('kyckling', 'Kyckling'), kind: 'alias', target: 'kycklinggrytor' },
      { ...option('vegetariskt', 'Vegetariskt'), kind: 'alias', target: 'vegetariska-grytor' },
    ]),
  category('soppor', 'Soppor', 'Värmande och fylliga soppor för både vardag och fest.',
    'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=800&q=80', [
      option('kottsoppor', 'Köttsoppor'),
      option('fisksoppor', 'Fisksoppor'),
      option('gronsakssoppor', 'Grönsakssoppor'),
      option('kramiga-soppor', 'Krämiga soppor'),
      option('kalla-soppor', 'Kalla soppor'),
    ], [
      { ...option('vegetariska', 'Vegetariska'), kind: 'separate' },
      { ...option('kyckling', 'Kyckling'), kind: 'separate' },
      { ...option('fisk', 'Fisk'), kind: 'alias', target: 'fisksoppor' },
      { ...option('kott', 'Kött'), kind: 'alias', target: 'kottsoppor' },
    ]),
  category('grillat', 'Grillat', 'Bästa recepten för grillen – från saftiga spett till grillade grönsaker.',
    'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80', [
      option('kott', 'Kött'),
      option('kyckling', 'Kyckling'),
      option('fisk-och-skaldjur', 'Fisk & skaldjur'),
      option('gronsaker', 'Grönsaker'),
      option('grillspett', 'Grillspett'),
    ], [
      { ...option('notkott', 'Nötkött'), kind: 'narrow', target: 'kott' },
      { ...option('flaskkott', 'Fläskkött'), kind: 'narrow', target: 'kott' },
      { ...option('fisk', 'Fisk'), kind: 'narrow', target: 'fisk-och-skaldjur' },
    ]),
  category('buffe', 'Buffé', 'Färgglada och lättlagade rätter som passar många gäster.',
    'https://images.unsplash.com/photo-1533777857889-4be7c70b33f7?auto=format&fit=crop&w=800&q=80', [
      option('kalla-ratter', 'Kalla rätter'),
      option('varma-ratter', 'Varma rätter'),
      option('sallader', 'Sallader'),
      option('smorgastartor', 'Smörgåstårtor'),
      option('buffepajer', 'Buffépajer'),
    ], [
      { ...option('kyckling', 'Kyckling'), kind: 'separate' },
      { ...option('ost', 'Ost'), kind: 'separate' },
      { ...option('korv', 'Korv'), kind: 'separate' },
      { ...option('frukt', 'Frukt'), kind: 'separate' },
      { ...option('smaratter', 'Smårätter'), kind: 'separate' },
    ]),
  category('sallader', 'Sallader', 'Varma och kalla sallader för både lunch och middag.',
    undefined, [
      option('varma-sallader', 'Varma sallader'),
      option('kalla-sallader', 'Kalla sallader'),
      option('matiga-sallader', 'Matiga sallader'),
      option('pastasallader', 'Pastasallader'),
      option('potatissallader', 'Potatissallader'),
      option('grona-sallader', 'Gröna sallader'),
      option('fruktsallader', 'Fruktsallader'),
    ]),
  category('saser-och-tillbehor', 'Såser & tillbehör', 'Såser, röror och andra tillbehör som kompletterar måltiden.',
    undefined, [
      option('varma-saser', 'Varma såser'),
      option('kalla-saser', 'Kalla såser'),
      option('dressing', 'Dressing'),
      option('marinader', 'Marinader'),
      option('kryddsmor', 'Kryddsmör'),
      option('potatis', 'Potatis'),
      option('gronsakstillbehor', 'Grönsakstillbehör'),
      option('roror', 'Röror'),
    ]),
  category('efterratter', 'Efterrätter', 'Ljuvliga sötsaker, pajer, tårtor och svalkande desserter.',
    'https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=800&q=80', [
      option('pannacotta', 'Pannacotta'),
      option('mousse', 'Mousse'),
      option('glass-och-sorbet', 'Glass & sorbet'),
      option('frukt-och-bar', 'Frukt & bär'),
      option('dessert-i-glas', 'Dessert i glas'),
      option('chokladdesserter', 'Chokladdesserter'),
      option('pavlova-och-marang', 'Pavlova & maräng'),
    ], [
      { ...option('tartor', 'Tårtor'), kind: 'separate' },
      { ...option('kakor', 'Kakor'), kind: 'separate' },
      { ...option('pajer', 'Pajer'), kind: 'separate' },
      { ...option('smakakor', 'Småkakor'), kind: 'separate' },
      { ...option('glass-och-parfait', 'Glass och parfait'), kind: 'separate' },
    ]),
  category('bakning', 'Bakning', 'Doftande surdegsbröd, fluffiga bullar, muffins och småkakor.',
    'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80', [
      option('mjuka-kakor', 'Mjuka kakor'),
      option('smakakor', 'Småkakor'),
      option('tartor', 'Tårtor'),
      option('sota-pajer', 'Söta pajer'),
      option('cheesecakes', 'Cheesecakes'),
      option('bullar-och-vetebrod', 'Bullar & vetebröd'),
      option('muffins-och-cupcakes', 'Muffins & cupcakes'),
      option('brownies-och-kladdkakor', 'Brownies & kladdkakor'),
      option('bakelser', 'Bakelser'),
      option('brod-och-frallor', 'Bröd & frallor'),
    ], [
      { ...option('brod', 'Bröd'), kind: 'narrow', target: 'brod-och-frallor' },
      { ...option('bullar', 'Bullar'), kind: 'narrow', target: 'bullar-och-vetebrod' },
      { ...option('muffins', 'Muffins'), kind: 'narrow', target: 'muffins-och-cupcakes' },
    ]),
  category('frukost-och-brunch', 'Frukost & brunch', 'Recept för morgonen och långfrukosten.',
    undefined, [
      option('aggratter', 'Äggrätter'),
      option('pannkakor-och-vafflor', 'Pannkakor & våfflor'),
      option('grot', 'Gröt'),
      option('granola-och-musli', 'Granola & müsli'),
      option('smoothies', 'Smoothies'),
      option('smorgasar', 'Smörgåsar'),
    ]),
  category('drycker', 'Drycker', 'Varma och kalla drycker, från lemonader till drinkar.',
    undefined, [
      option('alkoholfria-drinkar', 'Alkoholfria drinkar'),
      option('drinkar-och-cocktails', 'Drinkar & cocktails'),
      option('lemonader', 'Lemonader'),
      option('varma-drycker', 'Varma drycker'),
      option('milkshakes', 'Milkshakes'),
    ]),
  category('sylt-och-inlaggningar', 'Sylt & inläggningar', 'Sylt, saft, chutney och inläggningar.',
    undefined, [
      option('sylt-och-marmelad', 'Sylt & marmelad'),
      option('saft', 'Saft'),
      option('inlagda-gronsaker', 'Inlagda grönsaker'),
      option('picklat', 'Picklat'),
      option('chutney', 'Chutney'),
      option('konservering', 'Konservering'),
    ]),
] as const satisfies readonly CategoryInfo[];

export type MainCategory = (typeof CATEGORIES)[number]['value'];

export function findCategoryByValue(value: string) {
  return CATEGORIES.find((category) => category.value === value);
}
