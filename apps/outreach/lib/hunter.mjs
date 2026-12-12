// Hunter domain search with up to two API keys. The second key is used only when the first is
// rejected or out of credits (HTTP 401, 402, 403 or 429). Keys come from the server environment.
export const hunterKeys = env => [env.HUNTER_API_KEY, env.HUNTER_API_KEY_2].map(k => String(k || '').trim()).filter(Boolean);

export async function hunterDomainSearch(params, env, fetcher = fetch) {
  const keys = hunterKeys(env);
  if (!keys.length) throw Error('hunter_setup');
  for (const [i, key] of keys.entries()) {
    const response = await fetcher('https://api.hunter.io/v2/domain-search?' + new URLSearchParams(params), {
      headers: {'X-API-KEY': key}, redirect: 'error', signal: AbortSignal.timeout(20000)
    });
    if (response.ok) return (await response.json()).data;
    if (![401, 402, 403, 429].includes(response.status) || i === keys.length - 1) throw Error('hunter_error');
  }
}
