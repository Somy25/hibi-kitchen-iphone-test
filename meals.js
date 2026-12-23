import {identify,signature} from './parser.js'
// 1人分。時間、風味・栄養の組合せ・節約の試作用スコア（各1〜3）
const source=[
 ['トマトと卵の炒め物',8,332,'トマト1個 卵1個 油5g','角切りトマトを炒め、溶き卵を加えてしっかり火を通す。'],
 ['鶏のトマト煮',25,332,'鶏もも150g トマト1個 塩1g','鶏肉を焼き、刻んだトマトと塩を加え中心まで火を通す。'],
 ['豚こまと白菜の蒸し煮',15,233,'豚こま100g 白菜150g しょうゆ8g','白菜と豚肉を重ね、水少々としょうゆを加えて肉に十分火が通るまで蒸す。'],
 ['鮭としめじの包み蒸し',20,331,'鮭100g しめじ60g バター5g','材料をホイルに包み、フライパンで魚の中心まで蒸し焼きにする。'],
 ['にんじんのごま和え',7,213,'にんじん80g ごま油4g 塩1g','千切りをゆでて水を切り、ごま油と塩で和える。'],
 ['豆腐のみそ汁',10,223,'豆腐80g ねぎ10g みそ12g','水180mlを沸かし豆腐とねぎを煮てみそを溶く。'],
 ['玉ねぎの卵とじ',10,223,'玉ねぎ80g 卵1個 しょうゆ6g','薄切りを少量の水としょうゆで煮て卵を流し入れ固める。'],
 ['小松菜と油揚げの煮びたし',12,232,'小松菜100g 油揚げ20g しょうゆ6g','刻んだ油揚げと小松菜を水としょうゆでさっと煮る。'],
 ['キャベツの塩炒め',6,113,'キャベツ120g 塩1g 油4g','ざく切りを強火で炒め塩を振る。'],
 ['じゃがいものチーズ焼き',18,322,'じゃがいも120g チーズ25g','薄切りを柔らかくゆで、チーズをのせて焼く。'],
 ['きゅうりの酢の物',5,213,'きゅうり1本 酢10g 砂糖3g','薄切りにして砂糖を溶かした酢と和える。'],
 ['豚もやし炒め',10,333,'豚こま90g もやし100g しょうゆ8g','豚肉に十分火を通し、もやしを加えて炒めしょうゆを回す。'],
 ['かぼちゃのミルク煮',20,222,'かぼちゃ120g 牛乳100ml','かぼちゃを少量の水で蒸し煮にし牛乳を加えて温める。'],
 ['バナナヨーグルト',3,221,'バナナ1本 ヨーグルト100g','輪切りにしたバナナにヨーグルトを添える。'],
 ['納豆ごはん',3,223,'納豆1パック ごはん150g','納豆をよく混ぜ、温かいごはんにのせる。'],
 ['焼きトマト',9,211,'トマト1個 チーズ20g','輪切りにチーズをのせフライパンで蒸し焼きにする。'],
 ['豆腐の照り焼き',15,323,'豆腐150g しょうゆ8g 砂糖4g','水を切った豆腐を焼き、しょうゆと砂糖を絡める。'],
 ['鶏むねと大根の煮物',30,232,'鶏むね120g 大根120g しょうゆ10g','鶏肉と大根を水としょうゆで肉の中心まで十分に煮る。'],
 ['ハムと卵の朝食焼き',6,222,'ハム2枚 卵1個','ハムを焼き、卵を割り入れふたをして黄身まで固める。'],
 ['ブロッコリーの温サラダ',8,212,'ブロッコリー100g マヨネーズ10g','小房に分けてゆで、水を切ってマヨネーズを添える。']
]
export const recipes=source.map(([name,time,marks,text,method])=>({name,time,marks,method,parts:text.split(' ').map(p=>{
 const [,food,n,unit]=p.match(/^(.+?)(\d+)(.+)$/)
 return {food,n:+n,unit}
})}))
export const staples=['塩','砂糖','しょうゆ','みそ','酢','みりん','サラダ油','ごま油','オリーブ油','マヨネーズ','こしょう','鶏がらスープの素','オイスターソース','片栗粉','固形コンソメ','白ごま']
const aliases=new Map([
 ['醤油','しょうゆ'],['しょう油','しょうゆ'],['味噌','みそ'],['胡麻油','ごま油'],['ゴマ油','ごま油'],['オリーブオイル','オリーブ油'],
 ['ご飯','ごはん'],['生姜','しょうが'],['青ネギ','青ねぎ'],['鶏ガラスープの素','鶏がらスープの素'],
 ['豚ひき肉','豚ミンチ'],['豚挽肉','豚ミンチ'],['豚肉ミンチ','豚ミンチ'],['鯖水煮缶','サバ水煮缶'],['さば水煮缶','サバ水煮缶']
])
export function foodKey(name){
 const key=identify(name).name.normalize('NFKC').trim()
 return aliases.get(key)??key
}
const unitAliases=new Map([['グラム','g'],['G','g'],['mL','ml'],['ML','ml'],['cc','ml'],['ミリリットル','ml'],['大匙','大さじ'],['小匙','小さじ'],['ヶ','個'],['コ','個'],['片','かけ']])
export function unitKey(unit){
 const u=(unit||'').normalize('NFKC').trim()
 return unitAliases.get(u)??u
}
export function confirmedKeys({pantry=[],confirmed=[]}){
 return new Set(pantry.filter(n=>staples.includes(n)&&confirmed.includes(n)).map(foodKey))
}
export function lots(data,pantry=[],confirmed=[]){
 const enough=confirmedKeys({pantry,confirmed})
 return data.flatMap(r=>r.items.map((i,index)=>{
  const weight=i.weight!=null,ambiguous=weight&&i.quantity!=null
  return {id:r.id,index,date:r.date,food:foodKey(i.name),zone:i.zone||'未設定',
   unit:ambiguous?'':weight?(['kg','g'].includes(i.unit)?'g':''):unitKey(i.countUnit),
   amount:ambiguous?null:weight?i.weight*(i.unit==='kg'?1000:1):i.quantity??null,item:i}
 })).filter(l=>l.item.include&&!l.item.deleted&&l.amount!==0).concat(pantry.map(name=>({food:foodKey(name),amount:null,unit:"",staple:true,confirmed:enough.has(foodKey(name))})))
}
export function plan(data,recipe,people,all=lots(data)){
 return recipe.parts.map(({food,n,unit})=>{
  const key=foodKey(food),target=unitKey(unit)
  const water=key==="水"
  const found=water?[]:all.filter(l=>l.food===key)
  const usable=found.filter(l=>l.unit===target&&l.amount!=null).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'))
  const have=+usable.reduce((s,l)=>s+l.amount,0).toFixed(12),need=n*people
  const confirmed=found.some(l=>l.confirmed)
  return {food,unit,need,have,usable,water,confirmed,staple:found.some(l=>l.staple),unknown:found.length>usable.length,missing:water||confirmed?0:Math.max(0,+(need-have).toFixed(12))}
 })
}
const avoid=[
 [/卵|玉子|たまご|タマゴ|エッグ/,/卵|マヨネーズ/],
 [/乳|ミルク|チーズ|バター|ヨーグルト/,/牛乳|バター|チーズ|ヨーグルト/],
 [/大豆|だいず|ダイズ|豆類/,/豆腐|納豆|油揚げ|みそ|しょうゆ/],
 [/小麦|こむぎ|グルテン/,/しょうゆ|みそ/],
 [/ごま|ゴマ|胡麻/,/ごま/],
 [/鶏|とり肉|チキン/,/鶏/],[/豚|ポーク/,/豚|ハム/],
 [/魚|鮭|さけ|サケ|サーモン/,/鮭/],[/バナナ|ばなな/,/バナナ/],
 [/じゃがいも|ジャガイモ|馬鈴薯/,/じゃがいも/],[/人参|ニンジン/,/にんじん/],
 [/玉葱|タマネギ|たまねぎ/,/玉ねぎ/],[/醤油/,/しょうゆ/],[/味噌/,/みそ/]
]
export function conflict(recipe,allergy=''){
 const input=allergy.normalize('NFKC').replace(/アレルギー/g,'')
 const terms=input.split(/[\s、,・/／;]+/).filter(Boolean)
 return recipe.parts.some(({food})=>terms.some(t=>food.includes(t)||t.includes(food))||
  avoid.some(([trigger,target])=>trigger.test(input)&&target.test(food)))
}
export const namesOf=e=>e.dishNames??[e.name]
export function recent(log,names,now=Date.now()){
 return names.filter(n=>log.some(e=>now-e.time<3*3600000&&namesOf(e).includes(n)))
}
export function ranked(data,{people,priority=[],allergy,history=[],pantry=[],confirmed=[],now=Date.now()},collection=recipes){
 const inventory=lots(data,pantry,confirmed)
 return collection.filter(r=>!conflict(r,allergy)&&!(r.requiresReview&&allergy?.trim())).map(recipe=>{
  const rows=plan(data,recipe,people,inventory)
  const past=history.filter(e=>namesOf(e).includes(recipe.name))
  const ratings=past.map(e=>e.ratings?.[recipe.name]).filter(Number.isFinite)
  const taste=ratings.reduce((s,v)=>s+v,0)*3/Math.max(1,ratings.length)
  const repeat=Math.min(8,past.reduce((s,e)=>s+5*Math.max(0,1-(now-e.time)/604800000),0))
  const personal=taste-repeat
  const [,balance,cost]=recipe.marks==null?[0,0,0]:String(recipe.marks).split('').map(Number)
  const use=rows.filter(r=>r.have>0&&r.have<=r.need).length
  const points={おいしさ:taste,栄養バランス:balance,食費節約:cost,時短:recipe.time==null?0:3-recipe.time/10,食材の使い切り:3*use/rows.length}
  const full=rows.filter(r=>!r.missing).length/rows.length
  const partial=rows.reduce((s,r)=>s+(r.missing?Math.min(1,r.have/r.need):0),0)
  const preference=priority.reduce((s,k)=>s+(points[k]||0),0)/Math.max(1,priority.length)
  const score=rows.filter(r=>r.staple&&r.missing).length*.15+(full===1?10:0)+12*full+3*partial+preference+personal
  return {recipe,rows,score,personal}
 }).sort((a,b)=>b.score-a.score)
}
export function cook(state,recipe,people,amounts,id,{allowEmpty=false,dishNames=[recipe.name],repeatOK=false}={}){
 if(state.log.some(e=>e.id===id))throw Error('記録済みです')
 if(!repeatOK&&recent(state.log,dishNames).length)throw Error('直近の調理記録を確認してください')
 const out=structuredClone(state),changes=[],used=[]
 const rows=plan(out.data,recipe,people)
 for(const [i,r] of rows.entries()){
  let left=amounts[i]
  if(!Number.isFinite(left)||left<0||left>r.have)throw Error(r.food+'の在庫量を確認してください')
  if(!left)continue
  used.push(r.food+left+r.unit)
  for(const l of r.usable){
   if(!left)break
   const receipt=out.data.find(x=>x.id===l.id)
   receipt.signature??=signature(receipt.items)
   const before={...l.item},take=Math.min(l.amount,left)
   const remaining=+(l.amount-take).toFixed(6)
   if(l.item.weight!=null)Object.assign(l.item,{weight:remaining,unit:'g'})
   else l.item.quantity=remaining
   l.item.version=(before.version||0)+1
   changes.push({id:l.id,index:l.index,before,version:l.item.version})
   left=+(left-take).toFixed(6)
  }
 }
 if(!changes.length&&!allowEmpty)throw Error('使用量を入力してください')
 out.log.push({id,dishNames,name:recipe.name,people,used,changes,time:Date.now()})
 return out
}
export function undo(state,id){
 const out=structuredClone(state),entry=out.log.at(-1)
 if(!entry||entry.id!==id)throw Error('最新の調理記録を確認してください')
 for(const c of entry.changes){
  const row=out.data.find(r=>r.id===c.id).items
  if(row[c.index].version!==c.version)throw Error('調理後に対象の在庫が変更されています')
  row[c.index]=c.before
 }
 out.log.pop()
 return out
}
