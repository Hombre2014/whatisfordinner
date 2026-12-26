import { z } from 'zod';
import { correctLine } from './corrections';

export {
  IDLE_CORRECTION_STATE,
  type CorrectionState,
} from './correction-form-state';
import type { CorrectionState } from './correction-form-state';

const POSITION_PATTERN = /^\d{1,6}$/;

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
  const recipeId = formData.get('recipeId');
  const position = formData.get('position');
  const ingredientId = formData.get('ingredientId');
  const teach = formData.get('teach') === 'on';

  const valid =
    typeof recipeId === 'string' &&
    typeof position === 'string' &&
    POSITION_PATTERN.test(position) &&
    typeof ingredientId === 'string' &&
    z.uuid().safeParse(ingredientId).success;
  if (!valid) return { attempt, status: 'invalid' };

  try {
    const saved = await correctLine(
      userId,
      recipeId,
      Number(position),
      ingredientId,
      teach
    );
    return { attempt, status: saved ? 'saved' : 'notFound' };
  } catch {
    // Never log here: the line can carry what the user wrote.
    return { attempt, status: 'failed' };
  }
};
