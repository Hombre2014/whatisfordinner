import { EQUIPMENT_KEYS, type EquipmentKey } from '@/lib/equipment/catalog';

/** The equipment a recipe needs, as checkboxes under one legend. */
export const RecipeEquipmentFields = ({
  legend,
  selected,
  labelFor,
}: {
  legend: string;
  /** The equipment that is ticked at first. */
  selected: string[];
  /** The name of each item, in the page language. */
  labelFor: (key: EquipmentKey) => string;
}) => (
  <fieldset>
    <legend className="text-sm font-medium">{legend}</legend>
    <div className="mt-3 grid gap-2 sm:grid-cols-2">
      {EQUIPMENT_KEYS.map(key => (
        <label key={key} className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="equipment"
            value={key}
            defaultChecked={selected.includes(key)}
            className="size-4 accent-primary"
          />
          {labelFor(key)}
        </label>
      ))}
    </div>
  </fieldset>
);
