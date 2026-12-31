import {test} from 'node:test';
import assert from 'node:assert/strict';
import {zpCache,zpUsageValues,zpLatestRound,zpSpeedSample} from '../src/usage-metrics.mjs';

test('native context and weighted cache counters retain zero and distinguish missing values',()=>{
  const u=zpUsageValues({contextWindow:{usedTokens:396431,maxTokens:1000000,cache:{inputTokens:396039,cacheReadTokens:393024,totalInputTokens:9209869,totalCacheReadTokens:8018816}}});
  assert.equal(u.percent,39.6431);assert(Math.abs(u.session.rate-87.0676445017839)<.000001);
  assert(Math.abs(u.request.rate-99.23871133903479)<.000001);
  assert.equal(zpUsageValues(null).percent,null);
  assert.equal(zpUsageValues({contextWindow:{usedTokens:0,maxTokens:1000}}).percent,0);
  assert.equal(zpCache(10,0).rate,0);assert.equal(zpCache(0,0).rate,null);
  assert.equal(zpCache(10,11).rate,null);assert.equal(zpCache(NaN,-1).rate,null);
});
test('TPS uses the latest native round, not a guessed total/duration',()=>{
  assert.equal(zpLatestRound([]),null);
  const round=zpLatestRound([{recordedAt:3000,requestIndex:2,tokensPerSecond:null,usage:{outputTokens:200}},
    {recordedAt:1000,requestIndex:1,tokensPerSecond:90,usage:{outputTokens:90}}]);
  assert.equal(round.tps,null);assert.equal(round.output,200);
  assert.equal(zpLatestRound([{recordedAt:4000,tokensPerSecond:0}]).tps,0);
});
test('estimated speed requires matching session samples and resets on counter rollback or idle',()=>{
  const first=zpSpeedSample(null,'one',100,1000,true);assert.equal(first.rate,null);
  const next=zpSpeedSample(first.point,'one',150,2000,true);assert.equal(next.rate,50);
  assert.equal(zpSpeedSample(next.point,'two',1000,3000,true).rate,null);
  assert.equal(zpSpeedSample(next.point,'one',10,3000,true).rate,null);
  assert.equal(zpSpeedSample(next.point,'one',200,3000,false).point,null);
  assert.equal(zpSpeedSample(next.point,'one',200,20000,true).rate,null);
});
