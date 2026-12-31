/* Numeric-only projections. No message, prompt, header or request body is retained. */
export function zpCount(value){return Number.isSafeInteger(value)&&value>=0?value:null;}
export function zpCache(input,cached,reportedRate=null){
  const i=zpCount(input),c=zpCount(cached);
  if(i!==null&&c!==null)return {input:i,cached:c,rate:i>0&&c<=i?c/i*100:null};
  return {input:i,cached:c,rate:typeof reportedRate==='number'&&Number.isFinite(reportedRate)&&reportedRate>=0&&reportedRate<=1?reportedRate*100:null};
}
export function zpUsageValues(usage){
  const context=usage?.contextWindow||{},cache=context.cache||usage?.cache||{};
  const used=zpCount(context.usedTokens),capacity=zpCount(context.maxTokens);
  return {
    used,capacity,percent:used!==null&&capacity>0?Math.min(100,used/capacity*100):null,
    session:zpCache(cache.totalInputTokens,cache.totalCacheReadTokens,cache.hitRate),
    request:zpCache(cache.inputTokens,cache.cacheReadTokens,cache.latestHitRate),
    output:zpCount(usage?.cumulative?.outputTokens),
  };
}
export function zpLatestRound(rounds){
  if(!Array.isArray(rounds))return null;
  let latest=null,score=-1;
  for(const r of rounds.slice(-128)){
    if(!r||typeof r!=='object')continue;
    const at=typeof r.recordedAt==='number'?r.recordedAt:Date.parse(r.recordedAt);
    const s=Number.isFinite(at)?at:zpCount(r.requestIndex)??-1;
    if(s>=score){latest=r;score=s;}
  }
  if(!latest)return null;
  const speed=latest.tokensPerSecond;
  return {tps:typeof speed==='number'&&Number.isFinite(speed)&&speed>=0?speed:null,
    at:typeof latest.recordedAt==='number'?latest.recordedAt:Date.parse(latest.recordedAt)||null,
    input:zpCount(latest.usage?.inputTokens),cached:zpCount(latest.usage?.cachedInputTokens),
    output:zpCount(latest.usage?.outputTokens),index:zpCount(latest.requestIndex)};
}
export function zpSpeedSample(previous,key,output,at,active){
  const n=zpCount(output),point=n!==null&&typeof key==='string'&&key?{key,output:n,at}:null;
  if(!active||!point)return {point:null,rate:null};
  if(!previous||previous.key!==key||n<previous.output||at<=previous.at||at-previous.at>10000)return {point,rate:null};
  if(n===previous.output||at-previous.at<200)return {point:previous,rate:null};
  return {point,rate:(n-previous.output)*1000/(at-previous.at)};
}
