/**
 * Reads a response body as JSON, refusing one that is larger than
 * `maxBytes`. `response.json()` has no limit, so the body is read in
 * chunks and the read stops as soon as the limit is passed.
 */
export const readLimitedJson = async (
  response: Response,
  maxBytes: number
): Promise<unknown> => {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel();
    throw new Error('Response too large');
  }
  if (!response.body) throw new Error('No response body');

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error('Response too large');
    }
    chunks.push(value);
  }
  const text = new TextDecoder().decode(
    chunks.length === 1 ? chunks[0] : Buffer.concat(chunks)
  );
  return JSON.parse(text);
};
