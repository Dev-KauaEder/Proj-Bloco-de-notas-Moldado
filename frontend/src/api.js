let refreshing=null;
async function rawFetch(path, options={}) {
  const headers={...(options.body!==undefined?{'Content-Type':'application/json'}:{}),...options.headers};
  return fetch('/api'+path,{credentials:'include',...options,headers,body:options.body!==undefined?JSON.stringify(options.body):undefined});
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
  if(!response.ok)throw new Error(result.error?.message||'A solicitação falhou.');
  return result;
}
