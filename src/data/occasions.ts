// src/data/occasions.ts
// Central definition av alla 11 tillfällen enligt specifikationen
import type { OccasionInfo } from '../types/recipe';

export const OCCASIONS = [
  {
    id: 'Vardagsmiddag',
    slug: 'vardagsmiddag',
    name: 'Vardagsmiddag',
    description: 'Snabba, goda och enkla middagar för hela familjen mitt i veckan.',
    imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Helgmiddag',
    slug: 'helgmiddag',
    name: 'Helgmiddag',
    description: 'Något extra gott och vällagat att njuta av när helgen är här.',
    imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Frukost',
    slug: 'frukost',
    name: 'Frukost',
    description: 'En härlig start på dagen med nybakat bröd, smoothies och goda tillbehör.',
    imageUrl: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Brunch',
    slug: 'brunch',
    name: 'Brunch',
    description: 'Långa och sköna helgmorgnar med både sött, matigt och gott kaffe.',
    imageUrl: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Födelsedag',
    slug: 'fodelsedag',
    name: 'Födelsedag',
    description: 'Festliga tårtor, kalasmat och rätter som sätter guldkant på firandet.',
    imageUrl: 'https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Sommarfest',
    slug: 'sommarfest',
    name: 'Sommarfest',
    description: 'Fräscha smaker, grillat och svalkande tillbehör för ljumma sommarkvällar.',
    imageUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Buffé',
    slug: 'buffe',
    name: 'Buffé',
    description: 'Plockmat, pajer och läckerheter som gör det smidigt att bjuda många.',
    imageUrl: 'https://images.unsplash.com/photo-1533777857889-4be7c70b33f7?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Midsommar',
    slug: 'midsommar',
    name: 'Midsommar',
    description: 'Klassiska svenska midsommarrätter, pajer, silltillbehör och jordgubbstårtor.',
    imageUrl: 'https://images.unsplash.com/photo-1506459225024-1428097a7e18?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Påsk',
    slug: 'pask',
    name: 'Påsk',
    description: 'Vårfräscha påskrätter, lamm, äggrätter och solgula desserter.',
    imageUrl: 'https://images.unsplash.com/photo-1521917441209-e886f0404a7b?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Jul',
    slug: 'jul',
    name: 'Jul',
    description: 'Doft av saffran, kanel, vörtbröd och julbordets allra mest älskade rätter.',
    imageUrl: 'https://images.unsplash.com/photo-1512474932049-78ac69ede12c?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'Nyår',
    slug: 'nyar',
    name: 'Nyår',
    description: 'Stämningsfulla festmenyer, lyxiga förrätter och eleganta desserter.',
    imageUrl: 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=800&q=80',
  },
] as const satisfies readonly OccasionInfo[];
