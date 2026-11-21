// src/data/categories.ts
// Central definition av huvudkategorier och underkategorier
import type { CategoryInfo } from '../types/recipe';

export const CATEGORIES: CategoryInfo[] = [
  {
    id: 'Förrätter',
    slug: 'forratter',
    name: 'Förrätter',
    description: 'Smakrika aptitretare, från kalla snittar till varma pajer och toast.',
    imageUrl: 'https://images.unsplash.com/photo-1541529086526-db283c563270?auto=format&fit=crop&w=800&q=80',
    subcategories: ['Kalla', 'Varma'] as const,
  },
  {
    id: 'Huvudrätter',
    slug: 'huvudratter',
    name: 'Huvudrätter',
    description: 'Mättande favoriter med kyckling, fisk, kött, pasta och vegetariskt.',
    imageUrl: 'https://images.unsplash.com/photo-1621996346565-e3d5d62816e8?auto=format&fit=crop&w=800&q=80',
    subcategories: ['Kyckling', 'Fisk', 'Nötkött', 'Fläskkött', 'Vegetariskt', 'Pasta'] as const,
  },
  {
    id: 'Soppor',
    slug: 'soppor',
    name: 'Soppor',
    description: 'Värmande och fylliga soppor för både vardag och fest.',
    imageUrl: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=800&q=80',
    subcategories: ['Vegetariska', 'Kyckling', 'Fisk', 'Kött'] as const,
  },
  {
    id: 'Grytor',
    slug: 'grytor',
    name: 'Grytor',
    description: 'Långkok och mustiga grytor som blir ännu godare dagen efter.',
    imageUrl: 'https://images.unsplash.com/photo-1547928576-a4a33237cbc3?auto=format&fit=crop&w=800&q=80',
    subcategories: ['Kött', 'Fisk', 'Kyckling', 'Vegetariskt'] as const,
  },
  {
    id: 'Efterrätter',
    slug: 'efterratter',
    name: 'Efterrätter',
    description: 'Ljuvliga sötsaker, pajer, tårtor och svalkande desserter.',
    imageUrl: 'https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=800&q=80',
    subcategories: ['Tårtor', 'Kakor', 'Pajer', 'Småkakor', 'Glass och parfait'] as const,
  },
  {
    id: 'Grillat',
    slug: 'grillat',
    name: 'Grillat',
    description: 'Bästa recepten för grillen – från saftiga spett till grillade grönsaker.',
    imageUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80',
    subcategories: ['Kyckling', 'Nötkött', 'Fläskkött', 'Fisk', 'Grönsaker'] as const,
  },
  {
    id: 'Buffé',
    slug: 'buffe',
    name: 'Buffé',
    description: 'Färgglada och lättlagade rätter som passar många gäster.',
    imageUrl: 'https://images.unsplash.com/photo-1533777857889-4be7c70b33f7?auto=format&fit=crop&w=800&q=80',
    subcategories: ['Kyckling', 'Ost', 'Korv', 'Frukt', 'Smårätter'] as const,
  },
  {
    id: 'Bakning',
    slug: 'bakning',
    name: 'Bakning',
    description: 'Doftande surdegsbröd, fluffiga bullar, muffins och småkakor.',
    imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80',
    subcategories: ['Bröd', 'Bullar', 'Muffins', 'Småkakor'] as const,
  },
];
