import { PlaceholderPage } from '@/components/layout/PlaceholderPage';
import { getPageMetadata } from '@/lib/page-metadata';

export const generateMetadata = () => getPageMetadata('help');

export default function HelpPage() {
  return <PlaceholderPage page="help" />;
}
