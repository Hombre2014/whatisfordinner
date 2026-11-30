import { PlaceholderPage } from '@/components/layout/PlaceholderPage';
import { getPageMetadata } from '@/lib/page-metadata';

export const generateMetadata = () => getPageMetadata('recipes');

export default function RecipesPage() {
  return <PlaceholderPage page="recipes" />;
}
