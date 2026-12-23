import {plan,cook,lots,staples,confirmedKeys,foodKey,unitKey} from './meals.js'

export function role(r){
 if(r.genre)return r.genre==='主食'?'主菜':r.genre
 if(/みそ汁/.test(r.name))return '汁物'
 return /鶏|鮭|豚|卵|納豆|豆腐/.test(r.name)?'主菜':'副菜'
}
export const minutes=dishes=>dishes.every(r=>r.time!=null)?dishes.reduce((s,r)=>s+r.time,0):null
export function combine(dishes){
 const parts=new Map()
 for(const recipe of dishes)for(const p of recipe.parts){
  const food=foodKey(p.food)
  const unit=p.unit==='kg'?'g':unitKey(p.unit)
  const key=JSON.stringify([food,unit])
  const part=parts.get(key)??{food,unit,n:0}
  part.n+=p.n*(p.unit==='kg'?1000:1)
  parts.set(key,part)
 }
 return {name:dishes.map(r=>r.name).join(' ＋ '),parts:[...parts.values()],notes:dishes.flatMap(r=>r.notes||[])}
}
export function generate(data,profile,plans,fixed=false){
 if(!lots(data).some(l=>l.food!=="水"))return []
 const inventory=lots(data,profile.pantry,profile.confirmed)
 const enough=confirmedKeys(profile)
 const noteKeys=new Map(plans.map(({recipe:r})=>[r,(r.notes||[]).map(n=>foodKey(n.food)).filter(k=>k!=='水'&&!enough.has(k))]))
 const fried=new Set(plans.map(p=>p.recipe).filter(r=>/フライ|コロッケ|揚げ?|カツ|天ぷら|バッファローウイング/.test(r.name.replaceAll('油揚げ',''))||[...r.parts,...r.notes||[]].some(p=>p.food==='揚げ油'||p.amount==='揚げ物用')))
 const previous=new Set(profile.previous||[])
 const pantry=new Set(staples.map(foodKey))
 const available=new Set(inventory.filter(l=>l.amount>0&&!pantry.has(l.food)&&l.food!=='水').map(l=>JSON.stringify([l.food,l.unit])))
 const usesStock=new Set()
 const published=plans.filter(p=>p.recipe.source)
 if(published.length)plans=published
 const priorities=profile.priority||[]
 const likes=(profile.likes||'').normalize('NFKC').split(/[、,・\s/]+/).filter(Boolean)
 const pool=plans.map(p=>p.recipe)
 const groups=['主菜','副菜','汁物'].map(type=>pool.filter(r=>role(r)===type))
 if(!fixed)for(const group of groups)group.push(null)
 const options=[]
 const points=new Map(plans.map(p=>[p.recipe,p.score+(p.personal||0)*30]))
 const prefer=new Map(pool.map(r=>{
  const words=[r.name,...r.parts.map(p=>p.food)].join(' ')
  return [r,likes.some(l=>words.includes(l)||(l==='和食'&&/しょうゆ|みそ|だし|和え|煮物/.test(words))||(l==='洋食'&&/チーズ|バター|ミルク|ベーコン/.test(words)))?1:0]
 }))
 // Cache only within this inventory and household. Merge before testing shortages.
 const prepared=new Map(pool.map(r=>[r,combine([r]).parts.map(p=>[JSON.stringify([p.food,p.unit]),p])]))
 for(const [r,parts] of prepared)if(parts.some(([key])=>available.has(key)))usesStock.add(r)
 const amounts=new Map()
 function match(dishes){
  const merged=new Map()
  for(const dish of dishes)for(const [key,p] of prepared.get(dish)){
   const prev=merged.get(key)
   merged.set(key,prev?{...p,n:prev.n+p.n}:p)
  }
  const rows=[]
  for(const [key,p] of merged){
   let byAmount=amounts.get(key)
   if(!byAmount)amounts.set(key,byAmount=new Map())
   if(!byAmount.has(p.n))byAmount.set(p.n,plan(data,{parts:[p]},profile.people,inventory)[0])
   rows.push(byAmount.get(p.n))
  }
  return rows
 }
 for(const main of groups[0])for(const side of groups[1])for(const soup of groups[2]){
  const dishes=[main,side,soup].filter(Boolean)
  if(!dishes.length||(!main&&side&&soup))continue
  const rows=match(dishes)
  const covered=rows.reduce((s,r)=>s+Math.min(1,r.have/r.need),0)
  const missing=rows.filter(r=>r.missing).length
  const clears=rows.filter(r=>r.have>0&&r.have<=r.need).length
  const time=minutes(dishes)
  const official=dishes.filter(r=>r.source).length
  const affinity=dishes.reduce((s,r)=>s+prefer.get(r)+points.get(r)/30,0)
  const utility=covered/rows.length*3+covered+clears*.3
  const bonus=priorities.reduce((s,p)=>s+({
   食材の使い切り:clears,食費節約:-missing*.3,時短:time==null?0:30/(time+1),
   栄養バランス:new Set(rows.map(p=>p.food)).size*.12,
   おいしさ:affinity
  }[p]??0),0)
  const check=rows.filter(r=>r.staple&&r.missing).length
  const needs=new Set(rows.filter(r=>r.missing).map(r=>r.food))
  for(const dish of dishes)for(const key of noteKeys.get(dish))needs.add(key)
  const count=needs.size
  options.push({count,usesStock:usesStock.has(dishes[0]),fried:dishes.some(r=>fried.has(r)),dishes,time,matched:rows.filter(r=>r.have>0).length,missing,utility,main:!!main,base:official+affinity+bonus+check*.5,uncertain:dishes.reduce((n,r)=>n+(r.notes?.length||0),0)})
 }
 // Prefer complete meals, then one or two outstanding ingredients.
 const picked=[],seen=new Set()
 // Use an unrelated shopping suggestion only if stock-based ideas run out.
 const relevant=o=>!o.count||o.usesStock
 const stockOptions=options.filter(relevant)
 const title=priorities.includes('食費節約')?'買い足し少なめ':priorities.includes('時短')&&options.some(o=>o.time!=null)?'時短':'在庫を活用'
 const tier=o=>o.count===0?0:o.count<=2?1:o.count
 for(let i=0;i<(fixed?2:3);i++){
  let best,score=-Infinity
  const reserve=i===2&&!picked.some(o=>o.main)&&options.some(o=>o.main)
  const candidates=stockOptions.some(o=>(!reserve||o.main)&&!picked.includes(o))?stockOptions:options
  for(const o of candidates){
   if(picked.includes(o)||reserve&&!o.main)continue
   const repeats=o.dishes.filter(r=>seen.has(r)).length
   const recent=o.dishes.filter(r=>previous.has(r.name)).length
   const value=-tier(o)*1000-o.count*4+(o.main?12:0)+(o.usesStock?16:0)+o.utility*2+o.base
    -repeats*60-recent*35-(o.fried&&picked.some(p=>p.fried)?25:0)
   if(value>score){best=o;score=value}
  }
  if(!best)break
  picked.push(best)
  best.dishes.forEach(r=>seen.add(r))
 }
 return picked.sort((a,b)=>tier(a)-tier(b)).map((o,i)=>({title:i===0?title:'買い足し少なめ',dishes:o.dishes,count:o.count}))
}
export function pending(state,id,dishes){
 const done=new Set(state.log.filter(e=>e.setId===id).flatMap(e=>e.dishNames))
 return dishes.filter(r=>!done.has(r.name))
}
export function recordSet(state,id,dishes,people,amounts,repeatOK=false){
 if(!id||!dishes.length||new Set(dishes.map(r=>r.name)).size!==dishes.length||pending(state,id,dishes).length!==dishes.length)throw Error('この献立で記録済みの料理があります')
 const recipe=combine(dishes)
 if(amounts.length!==recipe.parts.length)throw Error('材料を確認してください')
 const dishNames=dishes.map(r=>r.name)
 const entryId=JSON.stringify([id,dishNames])
 const out=cook(state,recipe,people,amounts,entryId,{allowEmpty:true,dishNames,repeatOK})
 Object.assign(out.log.at(-1),{setId:id,dishNames})
 return out
}
export function recordSingle(state,recipe,people,amounts,id,repeatOK=false){
 const active=state.selection
 const belongs=active?.names.includes(recipe.name)
 const attach=belongs&&pending(state,active.id,[recipe]).length
 if(belongs&&!attach&&!repeatOK)throw Error('選択中の献立で記録済みです')
 const out=cook(state,recipe,people,amounts,id,{repeatOK})
 if(attach)out.log.at(-1).setId=active.id
 return out
}
