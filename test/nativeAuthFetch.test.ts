import test from 'node:test';
import assert from 'node:assert/strict';
import { nativeAuthFetch } from '../src/services/nativeAuthFetch.ts';
import { singleFlight } from '../src/services/singleFlight.ts';

test('native requests include Bearer/mobile and omit browser Cookie/Origin transport', async () => {
  let count=0;
  await nativeAuthFetch('/api/missions/7',{headers:{Cookie:'do-not-send',Origin:'https://web.example.test'}},{baseUrl:'https://api.example.test',getAccessToken:async()=>'access-example',refresh:async()=>{throw new Error('Unexpected refresh');},fetch:async(url,init)=>{
    count++;assert.equal(url,'https://api.example.test/api/missions/7');const headers=new Headers(init?.headers);
    assert.equal(headers.get('Authorization'),'Bearer access-example');assert.equal(headers.get('X-Client-Type'),'mobile');assert.equal(headers.has('Origin'),false);assert.equal(headers.has('Cookie'),false);assert.equal(init?.credentials,'omit');return Response.json({data:{id:7}});
  }});
  assert.equal(count,1);
});
test('simultaneous expired-token requests rotate refresh once and all retry with the new token', async () => {
  let token='old',refreshes=0,sends=0;
  const refresh=singleFlight(async()=>{refreshes++;await new Promise(r=>setTimeout(r,5));token='fresh';return token;});
  const dependencies={baseUrl:'https://api.example.test',getAccessToken:async()=>token,refresh,fetch:async(_url:string,init?:RequestInit)=>{sends++;return new Response(null,{status:new Headers(init?.headers).get('Authorization')==='Bearer fresh'?200:401});}};
  const results=await Promise.all(Array.from({length:5},()=>nativeAuthFetch('/api/robots/9/status',{},dependencies)));
  assert.ok(results.every(r=>r.status===200));assert.equal(refreshes,1);assert.equal(sends,10);
});
test('a late 401 reuses the already-rotated access token instead of refreshing again', async () => {
  let token='old',refreshes=0;
  let release:()=>void=()=>{};const gate=new Promise<void>(r=>{release=r;});let sent=0;
  const refresh=singleFlight(async()=>{refreshes++;token='fresh';release();return token;});
  const dependencies={baseUrl:'https://api.example.test',getAccessToken:async()=>token,refresh,fetch:async(_url:string,init?:RequestInit)=>{
    const old=new Headers(init?.headers).get('Authorization')==='Bearer old';
    if(old && ++sent===2) await gate;
    return new Response(null,{status:old?401:200});
  }};
  const result=await Promise.all([nativeAuthFetch('/api/missions/1',{},dependencies),nativeAuthFetch('/api/missions/2',{},dependencies)]);
  assert.ok(result.every(r=>r.ok));assert.equal(refreshes,1);
});
test('abort after refresh does not dispatch a second request or invalidate the session', async () => {
  const c=new AbortController();let sends=0;
  await assert.rejects(nativeAuthFetch('/api/missions/1',{signal:c.signal},{baseUrl:'https://api.example.test',getAccessToken:async()=>'old',refresh:async()=>{c.abort();return 'fresh';},fetch:async()=>{sends++;return new Response(null,{status:401});}}),{name:'AbortError'});
  assert.equal(sends,1);
});
test('403 is not refreshed, and a repeated 401 is retried only once', async () => {
  for(const status of [403,401]) {
    let refreshes=0,sends=0;
    const response=await nativeAuthFetch('/api/missions/7',{}, {baseUrl:'https://api.example.test',getAccessToken:async()=>'old',refresh:async()=>{refreshes++;return 'fresh';},fetch:async()=>{sends++;return new Response(null,{status});}});
    assert.equal(response.status,status);assert.equal(refreshes,status===401?1:0);assert.equal(sends,status===401?2:1);
  }
});
test('Bearer tokens cannot be sent to signed Storage or another external origin', async () => {
  let sends=0;
  await assert.rejects(nativeAuthFetch('https://storage.example.test/signed',{}, {baseUrl:'https://api.example.test',getAccessToken:async()=>'secret-example',refresh:async()=>'fresh',fetch:async()=>{sends++;return new Response();}}),/Backend/);
  assert.equal(sends,0);
});
test('failed single-flight refresh can be retried later without caching the rejection', async () => {
  let calls=0;const refresh=singleFlight(async()=>{if(++calls===1)throw new Error('Network unavailable');return 'fresh';});
  await assert.rejects(refresh(),/Network unavailable/);assert.equal(await refresh(),'fresh');assert.equal(calls,2);
});
