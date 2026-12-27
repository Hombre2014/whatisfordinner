import { useTranslations } from 'next-intl';
import {
  NativeSelectOptGroup,
  NativeSelectOption,
} from '@/components/ui/native-select';
import type { PickerGroup } from '@/lib/kitchen/ingredient-picker';

/**
 * The options of an ingredient picker: a first option that means "none", then
 * one group per category. Used inside a `<select>`.
 */
export const IngredientOptions = ({
  groups,
  blankLabel,
}: {
  groups: PickerGroup[];
  blankLabel: string;
}) => {
  const t = useTranslations('Kitchen.categories');
  return (
    <>
      <NativeSelectOption value="">{blankLabel}</NativeSelectOption>
      {groups.map(group => (
        <NativeSelectOptGroup key={group.category} label={t(group.category)}>
          {group.items.map(item => (
            <NativeSelectOption key={item.id} value={item.id}>
              {item.label}
            </NativeSelectOption>
          ))}
        </NativeSelectOptGroup>
      ))}
    </>
  );
};
