import { PlaceholderPage } from '@/components/layout/PlaceholderPage';
import { getPageMetadata } from '@/lib/page-metadata';

export const generateMetadata = () => getPageMetadata('kitchen');

export default function KitchenPage() {
  return <PlaceholderPage page="kitchen" />;
}
