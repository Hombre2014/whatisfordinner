import { PlaceholderPage } from '@/components/layout/PlaceholderPage';
import { getPageMetadata } from '@/lib/page-metadata';

export const generateMetadata = () => getPageMetadata('dinner');

export default function DinnerPage() {
  return <PlaceholderPage page="dinner" />;
}
