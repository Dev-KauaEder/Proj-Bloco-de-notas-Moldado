let refreshing=null;

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export class ApiConnectionError extends Error {
  constructor(cause) {
    super('Não foi possível conectar ao servidor. Verifique a conexão e tente novamente.', { cause });
    this.name = 'ApiConnectionError';
  }
}

let connectionUnavailable = typeof navigator !== 'undefined' && !navigator.onLine;

function reportConnection(online) {
  if (typeof window === 'undefined') return;
  const wasUnavailable = connectionUnavailable;
  connectionUnavailable = !online;
  window.dispatchEvent(new CustomEvent('meu-espaco:connection-status', {
    detail: { online }
  }));
  if (online && wasUnavailable) {
    window.dispatchEvent(new Event('meu-espaco:connection-restored'));
  }
}

export function markConnectionOffline() {
  reportConnection(false);
}

async function rawFetch(path, options={}) {
  const headers={...(options.body!==undefined?{'Content-Type':'application/json'}:{}),...options.headers};
  try {
    const response = await fetch('/api'+path,{
      credentials:'include',
      ...options,
      cache:'no-store',
      headers,
      body:options.body!==undefined?JSON.stringify(options.body):undefined
    });
    reportConnection(response.status < 500);
    return response;
  } catch (error) {
    if (error instanceof TypeError) {
      reportConnection(false);
      throw new ApiConnectionError(error);
    }
    throw error;
  }
}
export async function api(path,options={}) {
  let response=await rawFetch(path,options);
  if(response.status===401 && !['/auth/login','/auth/register','/auth/refresh','/auth/forgot-password','/auth/verify-reset-code','/auth/reset-password'].includes(path)) {
    if(!refreshing) refreshing=rawFetch('/auth/refresh',{method:'POST'}).finally(()=>{refreshing=null;});
    const refreshed=await refreshing;
    if(refreshed.ok) response=await rawFetch(path,options);
  }
  if(response.status===204)return null;
  let result;
  try {result=await response.json();} catch {throw new Error('Resposta inválida do servidor.');}
  if(!response.ok)throw new ApiError(result.error?.message||'A solicitação falhou.',response.status);
  return result;
}
