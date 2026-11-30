import { PlaceholderPage } from '@/components/layout/PlaceholderPage';
import { getPageMetadata } from '@/lib/page-metadata';

export const generateMetadata = () => getPageMetadata('friends');

export default function FriendsPage() {
  return <PlaceholderPage page="friends" />;
}
