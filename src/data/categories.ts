// src/data/categories.ts
// Central definition av huvudkategorier och underkategorier
import type { CategoryInfo } from '../types/recipe';

type CategoryDefinition = Omit<CategoryInfo, 'subcategories'> & {
  subcategoryOptions: readonly { slug: string; name: string }[];
};

const categoryDefinitions = [
  {
    id: 'Förrätter',
    slug: 'forratter',
    name: 'Förrätter',
    description: 'Smakrika aptitretare, från kalla snittar till varma pajer och toast.',
    imageUrl: 'https://images.unsplash.com/photo-1541529086526-db283c563270?auto=format&fit=crop&w=800&q=80',
    subcategoryOptions: [
      { slug: 'kalla', name: 'Kalla' },
      { slug: 'varma', name: 'Varma' },
    ],
  },
  {
    id: 'Huvudrätter',
    slug: 'huvudratter',
    name: 'Huvudrätter',
    description: 'Mättande favoriter med kyckling, fisk, kött, pasta och vegetariskt.',
    imageUrl: '/images/recipes/kramig-kycklingpasta.webp',
    subcategoryOptions: [
      { slug: 'kyckling', name: 'Kyckling' },
      { slug: 'fisk', name: 'Fisk' },
      { slug: 'notkott', name: 'Nötkött' },
      { slug: 'flaskkott', name: 'Fläskkött' },
      { slug: 'vegetariskt', name: 'Vegetariskt' },
      { slug: 'pasta', name: 'Pasta' },
    ],
  },
  {
    id: 'Soppor',
    slug: 'soppor',
    name: 'Soppor',
    description: 'Värmande och fylliga soppor för både vardag och fest.',
    imageUrl: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=800&q=80',
    subcategoryOptions: [
      { slug: 'vegetariska', name: 'Vegetariska' },
      { slug: 'kyckling', name: 'Kyckling' },
      { slug: 'fisk', name: 'Fisk' },
      { slug: 'kott', name: 'Kött' },
    ],
  },
  {
    id: 'Grytor',
    slug: 'grytor',
    name: 'Grytor',
    description: 'Långkok och mustiga grytor som blir ännu godare dagen efter.',
    imageUrl: 'https://images.unsplash.com/photo-1547928576-a4a33237cbc3?auto=format&fit=crop&w=800&q=80',
    subcategoryOptions: [
      { slug: 'kott', name: 'Kött' },
      { slug: 'fisk', name: 'Fisk' },
      { slug: 'kyckling', name: 'Kyckling' },
      { slug: 'vegetariskt', name: 'Vegetariskt' },
    ],
  },
  {
    id: 'Efterrätter',
    slug: 'efterratter',
    name: 'Efterrätter',
    description: 'Ljuvliga sötsaker, pajer, tårtor och svalkande desserter.',
    imageUrl: 'https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=800&q=80',
    subcategoryOptions: [
      { slug: 'tartor', name: 'Tårtor' },
      { slug: 'kakor', name: 'Kakor' },
      { slug: 'pajer', name: 'Pajer' },
      { slug: 'smakakor', name: 'Småkakor' },
      { slug: 'glass-och-parfait', name: 'Glass och parfait' },
    ],
  },
  {
    id: 'Grillat',
    slug: 'grillat',
    name: 'Grillat',
    description: 'Bästa recepten för grillen – från saftiga spett till grillade grönsaker.',
    imageUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80',
    subcategoryOptions: [
      { slug: 'kyckling', name: 'Kyckling' },
      { slug: 'notkott', name: 'Nötkött' },
      { slug: 'flaskkott', name: 'Fläskkött' },
      { slug: 'fisk', name: 'Fisk' },
      { slug: 'gronsaker', name: 'Grönsaker' },
    ],
  },
  {
    id: 'Buffé',
    slug: 'buffe',
    name: 'Buffé',
    description: 'Färgglada och lättlagade rätter som passar många gäster.',
    imageUrl: 'https://images.unsplash.com/photo-1533777857889-4be7c70b33f7?auto=format&fit=crop&w=800&q=80',
    subcategoryOptions: [
      { slug: 'kyckling', name: 'Kyckling' },
      { slug: 'ost', name: 'Ost' },
      { slug: 'korv', name: 'Korv' },
      { slug: 'frukt', name: 'Frukt' },
      { slug: 'smaratter', name: 'Smårätter' },
    ],
  },
  {
    id: 'Bakning',
    slug: 'bakning',
    name: 'Bakning',
    description: 'Doftande surdegsbröd, fluffiga bullar, muffins och småkakor.',
    imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80',
    subcategoryOptions: [
      { slug: 'brod', name: 'Bröd' },
      { slug: 'bullar', name: 'Bullar' },
      { slug: 'muffins', name: 'Muffins' },
      { slug: 'smakakor', name: 'Småkakor' },
    ],
  },
] as const satisfies readonly CategoryDefinition[];

// Befintliga vyer och validering läser fortfarande svenska namn för underkategorier.
export const CATEGORIES = categoryDefinitions.map((definition) => ({
  ...definition,
  subcategories: definition.subcategoryOptions.map<string>(({ name }) => name),
}));
