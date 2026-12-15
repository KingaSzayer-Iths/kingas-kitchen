export interface OccasionInfo {
  readonly id: string;
  readonly slug: string;
  readonly value: string;
  readonly name: string;
  readonly description: string;
  readonly imageUrl?: string;
  readonly legacy?: { readonly slug: string; readonly value: string };
}

export const OCCASIONS = [
  {
    id: 'Frukost',
    value: 'Frukost',
    slug: 'frukost',
    name: 'Frukost',
    description: 'En härlig start på dagen med nybakat bröd, smoothies och goda tillbehör.',
    imageUrl: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Brunch',
    value: 'Brunch',
    slug: 'brunch',
    name: 'Brunch',
    description: 'Långa och sköna helgmorgnar med både sött, matigt och gott kaffe.',
    imageUrl: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Fika',
    value: 'Fika',
    slug: 'fika',
    name: 'Fika',
    description: 'Kakor, bullar och annat gott till kaffet eller teet.',
    imageUrl: undefined,
  },
  {
    id: 'Vardagsmiddag',
    value: 'Vardagsmiddag',
    slug: 'vardagsmiddag',
    name: 'Vardagsmiddag',
    description: 'Snabba, goda och enkla middagar för hela familjen mitt i veckan.',
    imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Helgmiddag',
    value: 'Helgmiddag',
    slug: 'helgmiddag',
    name: 'Helgmiddag',
    description: 'Något extra gott och vällagat att njuta av när helgen är här.',
    imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Romantisk middag',
    value: 'Romantisk middag',
    slug: 'romantisk-middag',
    name: 'Romantisk middag',
    description: 'Recept för en middag på tu man hand.',
    imageUrl: undefined,
  },
  {
    id: 'Buffé',
    value: 'Buffé',
    slug: 'buffe',
    name: 'Buffé',
    description: 'Plockmat, pajer och läckerheter som gör det smidigt att bjuda många.',
    imageUrl: 'https://images.unsplash.com/photo-1533777857889-4be7c70b33f7?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Födelsedag',
    value: 'Födelsedag',
    slug: 'fodelsedag',
    name: 'Födelsedag',
    description: 'Festliga tårtor, kalasmat och rätter som sätter guldkant på firandet.',
    imageUrl: 'https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Sommarfest',
    value: 'Fest',
    slug: 'fest',
    name: 'Fest',
    description: 'Festliga rätter och tillbehör för att bjuda och fira.',
    imageUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80',
    legacy: { slug: 'sommarfest', value: 'Sommarfest' },
  },
  {
    id: 'Påsk',
    value: 'Påsk',
    slug: 'pask',
    name: 'Påsk',
    description: 'Vårfräscha påskrätter, lamm, äggrätter och solgula desserter.',
    imageUrl: 'https://images.unsplash.com/photo-1521917441209-e886f0404a7b?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Midsommar',
    value: 'Midsommar',
    slug: 'midsommar',
    name: 'Midsommar',
    description: 'Klassiska svenska midsommarrätter, pajer, silltillbehör och jordgubbstårtor.',
    imageUrl: 'https://images.unsplash.com/photo-1506459225024-1428097a7e18?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Jul',
    value: 'Jul',
    slug: 'jul',
    name: 'Jul',
    description: 'Doft av saffran, kanel, vörtbröd och julbordets allra mest älskade rätter.',
    imageUrl: 'https://images.unsplash.com/photo-1512474932049-78ac69ede12c?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Nyår',
    value: 'Nyår',
    slug: 'nyar',
    name: 'Nyår',
    description: 'Stämningsfulla festmenyer, lyxiga förrätter och eleganta desserter.',
    imageUrl: 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=800&q=80',
  },
] as const satisfies readonly OccasionInfo[];

type OccasionDefinition = (typeof OCCASIONS)[number];
export type Occasion = OccasionDefinition['value'] | Extract<OccasionDefinition, { legacy: unknown }>['legacy']['value'];

export function matchesOccasionValue(occasion: OccasionInfo, value: string) {
  return occasion.value === value || occasion.legacy?.value === value;
}

export function findOccasionByValue(value: string) {
  return OCCASIONS.find((occasion) => matchesOccasionValue(occasion, value));
}
