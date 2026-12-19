async function request(url, options) {
  let response;
  try { response = await fetch(`/api/tickets${url}`, { ...options, signal: AbortSignal.timeout(10000) }); }
  catch { throw new Error('Unable to reach FixLog. Check the connection and retry.'); }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.message || 'Unexpected server response.');
    error.fields = data?.fields ?? {};
    error.status = response.status;
    throw error;
  }
  return data;
}
function json(method, body) { return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }; }
export const api = {
  async list() { const result = await request(''); if (!Array.isArray(result.tickets)) throw new Error('Invalid ticket list.'); return result.tickets; },
  create: body => request('', json('POST', body)),
  update: (id, body) => request(`/${encodeURIComponent(id)}`, json('PATCH', body)),
};
