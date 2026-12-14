import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

process.env.UPSTASH_REDIS_REST_URL = "https://redis.invalid";
process.env.UPSTASH_REDIS_REST_TOKEN = "test";
process.env.KV_REST_API_URL = "https://redis.invalid";
process.env.KV_REST_API_TOKEN = "test";
const { normalise } = await import("../api/weather.js");
const hour = 3600000;
test('18–19 uses the 19:00 accumulation, not the previous hour', () => {
    const t = Date.parse('2026-12-17T18:00Z');
    const rows = normalise([{end:t, wind:7, temp:5, mm:2, p:75}, {end:t+hour, mm:0, p:0},
        {end:t+2*hour, p:null}], 'UKMO');
    assert.equal(rows.get(t).p, 0);
    assert.equal(rows.get(t).wind, 7);
    assert.equal(rows.get(t).mm, 0);
    assert.equal(rows.has(t+hour), false);
});

async function fixture(date, dataset={}, missing=false) {
    const now = Date.parse(date);
    const hours = Array.from({length:101}, (_,i)=>({
        time:(Math.floor(now/hour)+i-4)*hour, source:'UKMO', p:60, mm:0.5, wind:7, gust:12
    }));
    const summary = {}, list = { replaceChildren(){}, append(){} };
    const panel = {dataset, querySelector:s=>s==='summary'?summary:list, addEventListener(){}};
    const document = {getElementById:id=>id==='courtOutlook'?panel:{style:{}}, createElement:()=>({})};
    vm.runInNewContext(readFileSync(new URL('../court-weather.js', import.meta.url),'utf8'), {
        document, Date:{now:()=>now}, setInterval(){}, AbortSignal,
        fetch:async()=>({ok:true,json:async()=>({checked:now,hours:missing?[]:hours})})
    });
    await new Promise(resolve=>setImmediate(resolve));
    return summary.textContent;
}
test('London time, rollover, live play, custom Saturday and missing hours', async()=>{
    assert.match(await fixture('2026-12-14T21:00Z'), /Thu 17 Dec · 18:00–20:00 · High rain risk/);
    assert.match(await fixture('2026-07-04T11:30Z'), /Sat 4 Jul · 11:00–13:00/);
    assert.match(await fixture('2026-07-04T12:00Z'), /Mon 6 Jul/);
    assert.match(await fixture('2026-07-04T12:00Z',{date:'2026-07-04',slot:'Saturday 11:00 AM to 2:00 PM'}), /11:00–14:00/);
    assert.match(await fixture('2026-03-28T16:00Z'), /Mon 30 Mar · 18:00–20:00/);
    assert.match(await fixture('2026-12-14T21:00Z',{},true), /incomplete/);
});

test('DataHub has priority, missing hours use UKMO, upstream failures never imply dry weather', async t => {
    const now = Math.floor(Date.now()/hour)*hour;
    process.env.UPSTASH_REDIS_REST_URL = 'https://redis.invalid';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'test';
    process.env.MET_OFFICE_API_KEY = 'private-test-key';
    const {default:handler} = await import('../api/weather.js?test');
    const res = { status(n){this.code=n;return this}, setHeader(){}, json(d){this.data=d} };
    let failed = false;
    t.mock.method(globalThis, 'fetch', async (url, opts) => {
        if (failed) throw new Error('offline');
        if (url.includes('redis.invalid')) return Response.json({result:JSON.parse(opts.body)[0]==='GET'?null:'OK'});
        if (url.includes('metoffice.gov.uk')) {
            assert.equal(opts.headers.apikey,'private-test-key');
            return Response.json({features:[{properties:{timeSeries:[
                {time:new Date(now+hour).toISOString(),probOfPrecipitation:45,totalPrecipAmount:1}
            ]}}]});
        }
        assert.equal(opts.headers,undefined);
        return Response.json({hourly:{time:[(now+hour)/1000,(now+2*hour)/1000],precipitation_probability:[30,22]}});
    });
    await handler({method:'GET'},res);
    assert.deepEqual(res.data.hours.map(r=>r.p),[45,22]);
    assert.ok(!JSON.stringify(res.data).includes('private-test-key'));
    failed=true;
    await handler({method:'GET'},res);
    assert.equal(res.code,503);
});
