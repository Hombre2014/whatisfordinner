/** What the correction form shows after a submit. Client-safe. */
export interface CorrectionState {
  /** Changes on every submit, so the screen can show the outcome once. */
  attempt: number;
  status: 'idle' | 'saved' | 'notFound' | 'invalid' | 'failed';
}

export const IDLE_CORRECTION_STATE: CorrectionState = {
  attempt: 0,
  status: 'idle',
};
