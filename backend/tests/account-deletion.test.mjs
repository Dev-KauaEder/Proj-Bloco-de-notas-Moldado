import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteAccount } from '../src/lib/account-deletion.js';

// Simula a interface do cliente pg. Não é um teste de integração PostgreSQL.
function fixture({missing=false, expiredSession=false, attempts=0, locked=false, expiredLock=false, failDelete=false}={}) {
  const account={password_hash:'fixture-hash',delete_failed_attempts:attempts,delete_locked_until:locked||expiredLock?'timestamp':null,delete_blocked:locked};
  const calls=[];let deleted=false, committed=false, rolledBack=false, compares=0;
  const deps={comparePassword:async(p,h)=>{compares++;assert.equal(h,'fixture-hash');return p==='correct';},transaction:async(fn)=>{
    try{const result=await fn({query:async(sql,params)=>{
      calls.push({sql,params});
      if(sql.startsWith('SELECT')&&sql.includes('FROM users WHERE')) {assert.deepEqual(params,[11]);return {rows:missing?[]:[account]};}
      if(sql.includes('FROM sessions WHERE')) {assert.deepEqual(params,[33,11]);return {rows:expiredSession?[]:[{id:33}]};}
      if(sql.startsWith('UPDATE users')) {assert.equal(params[0],11);account.delete_failed_attempts=params[1];return {rows:[]};}
      if(sql.startsWith('DELETE FROM users')) {assert.deepEqual(params,[11]);if(failDelete)throw Error('database error');deleted=true;return {rows:[]};}
      throw Error('Unexpected SQL');
    }});committed=true;return result;}catch(error){rolledBack=true;throw error;}
  }};
  return {deps,account,calls,run:(p='correct')=>deleteAccount(deps,11,33,p),get deleted(){return deleted},get committed(){return committed},get rolledBack(){return rolledBack},get compares(){return compares}};
}
test('senha correta exclui somente a conta autenticada',async()=>{const f=fixture();assert.equal(await f.run(),'deleted');assert.equal(f.deleted,true);assert.equal(f.committed,true);});
test('senha incorreta não exclui e confirma contador',async()=>{const f=fixture();assert.equal(await f.run('wrong'),'incorrect');assert.equal(f.account.delete_failed_attempts,1);assert.equal(f.deleted,false);assert.equal(f.committed,true);});
test('quinta tentativa inicia bloqueio persistente',async()=>{const f=fixture({attempts:4});assert.equal(await f.run('wrong'),'locked');assert.equal(f.account.delete_failed_attempts,5);assert.match(f.calls.at(-1).sql,/INTERVAL '10 minutes'/);assert.equal(f.deleted,false);});
test('bloqueio ativo impede até senha correta',async()=>{const f=fixture({locked:true});assert.equal(await f.run(),'locked');assert.equal(f.compares,0);assert.equal(f.deleted,false);});
test('bloqueio expirado reinicia a contagem',async()=>{const f=fixture({attempts:5,expiredLock:true});assert.equal(await f.run('wrong'),'incorrect');assert.equal(f.account.delete_failed_attempts,1);});
test('sessão revogada impede a operação',async()=>{const f=fixture({expiredSession:true});assert.equal(await f.run(),'expired');assert.equal(f.compares,0);assert.equal(f.deleted,false);});
test('conta inexistente não pode ser excluída',async()=>{const f=fixture({missing:true});assert.equal(await f.run(),'expired');assert.equal(f.compares,0);});
test('falha de banco não confirma exclusão',async()=>{const f=fixture({failDelete:true});await assert.rejects(f.run(),/database error/);assert.equal(f.committed,false);assert.equal(f.rolledBack,true);});
