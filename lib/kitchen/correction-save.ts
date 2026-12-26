import { z } from 'zod';
import { correctLine } from './corrections';

export {
  IDLE_CORRECTION_STATE,
  type CorrectionState,
} from './correction-form-state';
import type { CorrectionState } from './correction-form-state';

const POSITION_PATTERN = /^\d{1,6}$/;

/** The correction form. An unticked checkbox is not sent at all. */
const correctionSchema = z.object({
  recipeId: z.uuid(),
  position: z.string().regex(POSITION_PATTERN).transform(Number),
  ingredientId: z.uuid(),
  teach: z
    .literal('on')
    .optional()
    .transform(value => value === 'on'),
});

/**
 * Links one recipe line to the ingredient the user chose. The form carries the
 * recipe id, the line's position, the chosen ingredient and whether to teach
 * the name; the owner is checked in `correctLine`.
 */
export const saveCorrection = async (
  userId: string,
  formData: FormData,
  previous: CorrectionState
): Promise<CorrectionState> => {
  const attempt = previous.attempt + 1;
  const parsed = correctionSchema.safeParse({
    recipeId: formData.get('recipeId'),
    position: formData.get('position'),
    ingredientId: formData.get('ingredientId'),
    teach: formData.get('teach') ?? undefined,
  });
  if (!parsed.success) return { attempt, status: 'invalid' };
  const { recipeId, position, ingredientId, teach } = parsed.data;

  try {
    const saved = await correctLine(
      userId,
      recipeId,
      position,
      ingredientId,
      teach
    );
    return { attempt, status: saved ? 'saved' : 'notFound' };
  } catch {
    // Never log here: the line can carry what the user wrote.
    return { attempt, status: 'failed' };
  }
};
