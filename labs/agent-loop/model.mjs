/** One call to a model with the Messages API. Point MODEL_URL at the local server or at a real API. */
export async function callModel(body) {
  const response = await fetch(process.env.MODEL_URL ?? 'http://127.0.0.1:8111/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'anthropic-version': '2023-06-01', 'x-api-key': process.env.MODEL_KEY ?? 'none' },
    body: JSON.stringify({ model: process.env.MODEL_NAME ?? 'local', max_tokens: 700, ...body }),
  });
  if (!response.ok) throw new Error(`model: ${response.status} ${await response.text()}`);
  return response.json();
}
