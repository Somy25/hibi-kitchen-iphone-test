import {parse,identify,categories,register,fingerprint,similarReceipt,signature} from './parser.js'
const $=s=>document.querySelector(s), main=$('main')
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
import {openStore} from './storage.js'
let db
const read=k=>db.read(k)
const save=(k,v)=>db.set(k,v)

let busy=false
async function write(fn){
 if(busy)throw Error('保存中です。少し待ってください。')
 busy=true
 document.body.inert=true
 try{return await fn()}finally{busy=false;document.body.inert=false}
}
async function change(k,v,done){
 try{await write(()=>save(k,v));done()}catch(e){alert(e.message)}
}
let offline='オフライン起動の準備中です。'
function offlineStatus(value){
 offline=value
 if($('#offline'))$('#offline').textContent=value
}
function prepareOffline(){
 if(!('serviceWorker' in navigator))return offlineStatus('この接続ではオフライン起動を利用できません。')
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
  function report(){
   if(reg.waiting)return offlineStatus('更新があります。すべての画面を閉じてから開き直してください。')
   if(reg.active)offlineStatus('オフライン起動の準備ができました。')
   else if(!reg.installing)offlineStatus('準備に失敗しました。接続後に再読み込みしてください。')
  }
  function watch(){reg.installing?.addEventListener('statechange',report);report()}
  reg.addEventListener('updatefound',watch)
  watch()
  navigator.serviceWorker.ready.then(report)
 }).catch(()=>offlineStatus('オフライン起動の準備を確認できません。'))
}

import {confirmedKeys,foodKey,staples,lots,ranked,namesOf,recent,cook,undo,recipes,plan} from './meals.js'
import {combine,minutes,role,generate,pending,recordSingle,recordSet} from './sets.js'
import {official} from './public-recipes.js'
const keyFor=()=> 'sample'
function kitchen(demo){
 const saved=read(keyFor(demo))||[]
 const state=Array.isArray(saved)?{data:saved,log:[]}:saved
 for(const receipt of state.data)receipt.purchase??=structuredClone(receipt.items)
 return state
}
const historyFor=demo=>kitchen(demo).data
import {candidates,picture,recall,learn,reconcile} from './review.js'
const storeData=(demo,data)=>save(keyFor(demo),{...kitchen(demo),data})
const zones=['未設定','冷蔵','冷凍','常温']
const zoneField=i=>`<label>保存場所<select name="zone">${zones.map(z=>`<option ${i.zone===z?'selected':''}>${z}</option>`).join('')}</select></label>`
const choices=['おいしさ','栄養バランス','食費節約','時短','食材の使い切り']
const cover=label=>`<div class="cover"><span>${label}</span><small>食卓のイメージ（AI生成）</small></div>`
function screen(html){
 main.innerHTML=html
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
  main.animate([{opacity:.8,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:150,easing:'ease-out'})

 $('nav').hidden=!read('profile')
 window.scrollTo(0,0)
}
function setup(){
 const p=read('profile')||{}
 screen(`<h1>${p.people?'家庭設定':'わが家のことを教えてください'}</h1>
 <p>架空の家庭を設定してください。実際のアレルギー情報などは入力しないでください。</p>
 <form><section><label>家庭の人数（人）<input name="people" type="number" min="1" required value="${esc(p.people??1)}"></label>
 <label>料理の好み<input name="likes" placeholder="例　和食、薄味" value="${esc(p.likes)}"></label>
 <label>アレルギー<input name="allergy" placeholder="例　卵、そば" value="${esc(p.allergy)}"></label>
 <small>食材名を「、」で区切ってください。材料名と一部の関連語で献立を除外します。原材料表示も確認してください。</small></section>
 <h2>料理で重視すること（複数選択可）</h2><div class="chips">${choices.map(c=>`<label><input type="checkbox" name="priority" value="${c}" ${p.priority?.includes(c)?'checked':''}><span>${c}</span></label>`).join('')}</div>
 <h2>常備調味料</h2><p>複数選択可。残量は不明として扱います。食材画面から変更できます。</p>
 <div class="chips">${staples.map(n=>`<label><input type="checkbox" name="pantry" value="${n}" ${p.pantry?.includes(n)?'checked':''}><span>${n}</span></label>`).join('')}</div>
 <button class="primary">保存してホームへ</button><small>入力内容はこのブラウザに保存されます。</small></form>
 <small id="offline" role="status">${offline}</small>
 <details><summary>レシピの出典・利用条件</summary><p>自治体・防衛省の公開資料から材料を整理した${official.length}品と自作の検証用20品です。画像は自作イラストです。好みはこの端末の調理記録で付けた評価を使います。下記の外部検索先から分量は取得しません。</p>
 ${providers.map(p=>`<p><a href="${p.terms}" target="_blank" rel="noopener noreferrer">${p.name}の利用条件 ↗</a><small>${p.status} ・ ${p.note}</small></p>`).join('')}</details>`)

 $('form').onsubmit=e=>{
  e.preventDefault()
  const f=new FormData(e.target)
  change('profile',{...Object.fromEntries(f),priority:f.getAll('priority'),pantry:f.getAll('pantry')},home)
 }
}
const items=demo=>historyFor(demo).flatMap(r=>r.items.map((i,index)=>({...i,index,id:r.id,date:r.date,store:r.store}))).filter(i=>i.include&&!i.deleted&&i.quantity!==0&&i.weight!==0)
function cards(list){
 return list.map(i=>`<article><div class="row"><b>${esc(i.name)}</b><small>${esc(i.category)}</small></div>
 ${i.quantity==null?'<b class="unknown">数量不明</b>':i.quantity+esc(i.countUnit)} ・ ${i.weight??'重量不明'}${esc(i.unit)}
 <small>${esc(i.date||'日付不明')}　${esc(i.store||'店舗不明')}　${i.price==null?'価格不明':i.price+'円'}</small></article>`).join('')||'<section>まだ在庫はありません。</section>'
}
import {providers,plate,links} from './catalog.js'
let currentDemo=true
const mealSessions=new Map()
function mealSession(demo){
 const {data,log}=kitchen(demo)
 const signature=JSON.stringify([data,log,read('profile')])
 if(mealSessions.get(demo)?.signature!==signature)mealSessions.set(demo,{signature,confirmed:[],previous:[],shown:[]})
 return mealSessions.get(demo)
}
function tab(id){
 for(const button of document.querySelectorAll('nav button'))button.setAttribute('aria-current',button.id===id?'page':'false')
}
function home(){const session=mealSession(currentDemo);session.previous=session.shown;menu(currentDemo,'home')}
const undoStack=[[],[]]
async function updateStock(demo,item,patch,after){
 try{
  await write(async()=>{
   const data=historyFor(demo)
   const receipt=data.find(r=>r.id===item.id)
   const current=receipt?.items[item.index]
   if(!current||(current.version??0)!==(item.version??0))throw Error('在庫が更新されています。一覧を開き直してください。')
   receipt.signature??=signature(receipt.items)
   Object.assign(current,patch,{version:(current.version??0)+1})
   await storeData(demo,data)
   after?.(current.version)
  })
  stock(demo)
 }catch(error){alert(error.message)}
}
function editStock(demo,item){
 screen(`<h1>在庫を編集</h1><p>架空データ ・ 空欄は不明として保存します。</p>
 <form>${zoneField(item)}<label>商品名<input name="name" required value="${esc(item.name)}"></label>
 <small>自動減算には数量と単位、または総重量のどちらか一方を入力してください。</small>
 <label>分類<select name="category">${categories.map(c=>`<option ${item.category===c?'selected':''}>${c}</option>`).join('')}</select></label>
 <div class="row"><label>数量<input name="quantity" type="number" min="0" step="any" placeholder="数量不明" value="${esc(item.quantity)}"></label>
 <label>数量単位<input name="countUnit" value="${esc(item.countUnit)}"></label></div>
 <div class="row"><label>重量<input name="weight" type="number" min="0" step="any" value="${esc(item.weight)}"></label>
 <label>重量単位<select name="unit"><option></option><option>g</option><option>kg</option></select></label></div>
 <label>行の金額（円）<input name="price" type="number" min="0" value="${esc(item.price)}"></label>
 <button class="primary">変更を保存</button><button type="button">キャンセル</button></form>`)
 $('[name=unit]').value=item.unit||''
 $('form button[type=button]').onclick=()=>stock(demo)
 $('form').onsubmit=e=>{
  e.preventDefault()
  const patch=Object.fromEntries(new FormData(e.target))
  for(const key of ['quantity','weight','price'])patch[key]=patch[key]===''?null:Number(patch[key])
  patch.name=patch.name.trim()
  patch.countUnit=patch.quantity===null?null:patch.countUnit.trim()||null
  patch.unit=patch.unit||null
  if(!patch.name||((patch.weight===null)!==(patch.unit===null)))return alert('商品名を入力し、重量と単位をセットで指定してください。')
  updateStock(demo,item,patch)
 }
}
function stock(demo=true,zone=''){
 currentDemo=demo;tab('stock')
 const list=items(demo).reverse().filter(i=>!zone||(i.zone||'未設定')===zone),stack=undoStack[Number(demo)]
 const data=historyFor(demo)
 const groups=Object.groupBy(lots(data).filter(l=>!zone||l.zone===zone),l=>l.food)
 const summary=Object.entries(groups).map(([food,rows])=>{
  const totals=Object.entries(Object.groupBy(rows,l=>l.unit&&l.amount!=null?l.unit:'')).map(([unit,entries])=>unit?Number(entries.reduce((s,l)=>s+l.amount,0).toFixed(4))+esc(unit):'要確認 '+entries.length+'件')
  return `<div><span>${esc(food)}</span><b>${totals.join(' ＋ ')}</b></div>`
 }).join('')
 screen(`<h1>食材</h1>
 ${demo?'<p class="warn">架空データ専用</p>':''}
 ${stack.length?'<p role="status">'+esc(stack.at(-1).name)+'を削除しました。<button id="undo">削除を取り消す</button></p>':''}
 <button id="suggest" class="primary">この食材で献立を探す</button>
 <select id="zone" aria-label="保存場所で絞り込み"><option value="">すべての保存場所</option>${zones.map(z=>`<option>${z}</option>`).join('')}</select>
 <section class="totals"><b>食材別の合計</b>${summary||(zone?'この保存場所には食材がありません。':'まだ在庫はありません。レシートから食材を登録できます。')}</section>
 <section class="totals pantry"><b>常備調味料 ・ 残量不明</b>
 ${(read('profile').pantry||[]).map(n=>`<div>${esc(n)}<button data-out="${esc(n)}">切れた</button></div>`).join('')}
 <button id="pantryEdit">常備品を追加・削除</button></section>
 <details><summary>購入履歴（登録時）</summary>${data.slice().reverse().map(r=>`<p>${esc(r.date)}　${esc(r.store)}<br>${r.purchase.map(i=>esc(i.name)+' '+esc(i.quantity??'')+esc(i.countUnit)+ ' '+esc(i.weight??'')+esc(i.unit)).join('、')}</p>`).join('')}</details>
 <h2>購入ごとの在庫</h2>${cards(list)}`)
 $('#zone').value=zone
 $('#pantryEdit').onclick=setup
 main.querySelectorAll('[data-out]').forEach(b=>b.onclick=()=>{
  const p=read('profile')
  change('profile',{...p,pantry:p.pantry.filter(n=>n!==b.dataset.out)},()=>stock(demo,zone))
 })
 $('#zone').onchange=e=>stock(demo,e.target.value)
 $('#suggest').onclick=()=>menu(demo)
 if(stack.length)$('#undo').onclick=()=>updateStock(demo,stack.at(-1),{deleted:false},()=>stack.pop())
 main.querySelectorAll('article').forEach((card,index)=>{
  const item=list[index]
  card.insertAdjacentHTML('afterbegin','<small>'+esc(item.zone||'未設定')+'</small>')
  card.insertAdjacentHTML('beforeend','<div class="row actions"><button class="edit">編集</button><button class="remove">削除</button></div>')
  card.querySelector('.edit').onclick=()=>editStock(demo,item)
  card.querySelector('.remove').onclick=()=>updateStock(demo,item,{deleted:true},version=>stack.push({...item,version}))
 })

}
const sample='架空スーパー 青葉店\n2026/04/12\nトマト 2個 298円\n鶏モモ 320g 420円\n洗剤 350円\n値引 -20円\n合計 1048円'
const formatAmount=n=>Number.isInteger(n)?String(n):Math.abs(n*12-Math.round(n*12))<1e-8?
  [2,3,4,6,12].map(d=>[Math.round(n*d),d]).find(([m,d])=>Math.abs(m/d-n)<1e-8).join('/'):String(+n.toFixed(6))
function attribution(recipe){
 const s=recipe.source
 if(!s)return '<p>'+esc(recipe.method)+'</p>'
 return `<div class="sources"><a class="partner" target="_blank" rel="noopener noreferrer" href="${s.url}">公式の作り方を開く${s.holder==='福井県'?'（CSV）':''} ↗</a>
 <small>出典　${s.holder}「${s.title}」${s.page?'PDF '+s.page+'ページ':''}（原資料 ${recipe.servings}人分）${s.contributors?'<br>'+s.contributors:''}</small>
 <small>${s.changes}</small>
 <a target="_blank" rel="noopener noreferrer" href="${s.licenseEvidence}">利用条件の根拠</a> ・ <a target="_blank" rel="noopener noreferrer" href="${s.licenseUrl}">${s.license}</a></div>`
}
function menu(demo,view='menu',filter='すべて'){
 currentDemo=demo
 const state=kitchen(demo),session=mealSession(demo),saved=read('profile')
 const profile={...saved,history:state.log,confirmed:session.confirmed,previous:session.previous}
 const enough=confirmedKeys(profile)
 const plans=ranked(state.data,profile,[...official,...recipes])
 const stocked=lots(state.data).some(l=>l.food!=='水')
 const last=state.log.at(-1)
 function verified(dishes,action){
  const hits=recent(state.log,dishes.map(r=>r.name))
  if(!hits.length||confirm(hits.join('、')+' は3時間以内に記録済みです。別の調理としてもう一度在庫を減らしますか？'))action(!!hits.length)
 }
 const allergyLabel=recipe=>recipe.requiresReview||profile.allergy?.trim()||recipe.parts.some(p=>/ハム|しょうゆ|みそ|マヨネーズ|チーズ|パン|納豆|油揚げ|ヨーグルト/.test(p.food))?'アレルギー要確認':'原材料表示を確認'
 const status=r=>r.water?'水 '+formatAmount(r.need)+r.unit+'（調理用）':r.confirmed?r.food+'（今回分確認済み）':r.food+(r.staple&&r.missing?'（常備・残量不明）':'　')+(r.missing?(r.unknown?'要確認（最大 '+formatAmount(r.missing)+r.unit+' 不足）':'不足 '+formatAmount(r.missing)+r.unit):'在庫あり')
 const origin=r=>r.source?r.source.holder+' ・ '+r.genre:'検証用 ・ 約'+r.time+'分'
 const pantryKeys=new Set(profile.pantry?.map(foodKey))
 const notes=r=>r.notes?.length?`<p class="notice">別途確認（換算・減算なし）<br>${r.notes.map(n=>n.food+' '+n.amount+(enough.has(foodKey(n.food))?'（今回分確認済み）':pantryKeys.has(foodKey(n.food))?'（常備・残量不明）':'')).join('、')}</p>`:''
 async function commit(action,destination=view==='log'?'menu':'log'){
  try{
   await write(async()=>{
    if(JSON.stringify(kitchen(demo))!==JSON.stringify(state)||JSON.stringify(read('profile'))!==JSON.stringify(saved))throw Error('在庫または設定が更新されました。献立を開き直してください。')
    await save(keyFor(demo),action())
   })
   menu(demo,destination)
  }catch(e){alert(e.message)}
 }
 const homeView=view==='home'
 const shoppingKey='sampleDish'
 const chosen=plans.find(p=>p.recipe.name===read(shoppingKey))||plans[0]
 const warning='<p class="notice">アレルギー要確認。加工品や複合調味料を含め、使用前に原材料と商品表示を確認してください。</p>'
 const badge=demo?'<small class="unknown">架空データ</small>':''
 const list=homeView?[]:plans.filter(({recipe:r})=>filter==='すべて'||(r.source?.holder===filter?true:filter==='検証用'?!r.source:r.genre===filter))
 const shoppingList=rows=>rows.filter(r=>r.missing).map(r=>`<label><input type="checkbox"> ${esc(status(r))}</label>`).join('')||'定量分の買い足しなし'
 const logButton='<button id="records">調理記録</button>'
 function setPanel(){
  const pool=plans.map(p=>p.recipe)
  const selection=state.selection
  const dishes=selection?.names.map(n=>pool.find(r=>r.name===n))||[]
  const valid=dishes.length&&dishes.every(Boolean)
  const left=valid?pending(state,selection.id,dishes):[]
  const hasStock=stocked
  const totalTime=rs=>minutes(rs)==null?'所要時間未掲載の料理あり':'目安 約'+minutes(rs)+'分（順に調理）'
  const createId=()=>Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
  const summary=rs=>plan(state.data,combine(rs),profile.people,lots(state.data,profile.pantry,profile.confirmed))
  function table(rows){
   return rows.map(r=>`<div class="requirement"><b>${esc(r.food)}　${formatAmount(r.need)}${esc(r.unit)}</b><small>${esc(status(r))}</small></div>`).join('')
  }
  const open=()=>menu(demo,'set')
  const saveSelection=(names,id=createId())=>commit(()=>({...state,selection:{id,names}}),'set')
  const activeLink=valid?`<button class="primary" id="resume">選択中の献立 ・ ${left.length?`残り${left.length}品`:'調理済み'}</button>`:''
  const resume=()=>{if($('#resume'))$('#resume').onclick=open}
  if(view==='set'&&valid){
   const rows=summary(left)
   screen(`<button id="back">献立候補へ</button>${badge}<div class="heading"><h1>選んだ献立</h1>${logButton}</div>
   <small>${profile.people}人分 ・ ${totalTime(dishes)}</small>${warning}
   ${dishes.map((r,i)=>{
    const done=!left.includes(r)
    return `<article class="course"><div class="courseHead">${plate(r)}<div><small>${origin(r)}</small><h2>${r.name}</h2><small class="unknown">${allergyLabel(r)}</small></div></div>
    <small>${r.parts.map(p=>p.food+' '+(p.size||'')+formatAmount(p.n*profile.people)+p.unit).join('、')}</small>${notes(r)}
    <details><summary>作り方・出典</summary>${attribution(r)}</details>
    ${done?'<b>調理記録済み</b>':`<label>料理を変更<select class="swap" data-index="${i}">${pool.filter(o=>role(o)===role(r)).map(o=>`<option value="${o.name}" ${o===r?'selected':''}>${o.name}（${origin(o)}）</option>`).join('')}</select></label>
    <button class="one" data-index="${i}">この料理だけ記録</button>`}</article>`
   }).join('')}
   ${left.length?`<h2>未調理分の必要量</h2><section>${table(rows)}</section>
   <h2>買い物リスト</h2><section>${shoppingList(rows)}${left.map(notes).join('')}</section>
   <button id="inventory">在庫量・単位を修正</button>
   <button class="primary" id="batch">${left.length===dishes.length?'献立全体':'残りの料理'}をまとめて記録</button>`:'<section>すべての料理を記録しました。</section>'}`)
   $('#back').onclick=()=>menu(demo)
   $('#records').onclick=()=>menu(demo,'log')
   for(const select of main.querySelectorAll('.swap'))select.onchange=()=>{
    const names=selection.names.slice()
    names[+select.dataset.index]=select.value
    saveSelection(names,selection.id)
   }
   function confirmUse(targets){
    const usage=summary(targets)
    screen(`<button id="cancelUse">献立に戻る</button>${badge}<h1>使用量を確認</h1>
    <p>${targets.map(r=>r.name).join(' ＋ ')} ・ ${profile.people}人分</p>
    ${warning}<small>在庫から実際に使った分だけ入力してください。購入日の古い順に減算します。すべて0なら記録のみ残ります。</small>
    ${targets.map(notes).join('')}
    <form>${usage.map(r=>r.water?'<small>'+status(r)+'</small><input type="number" hidden value="0">':`<section><label>${r.food} ・ 必要量 ${formatAmount(r.need)}${r.unit}<small>減算可能 ${formatAmount(r.have)}${r.unit}${r.confirmed?' ／ 常備分は確認済み':r.unknown?' ／ 数量・単位の確認が必要な在庫あり':''}</small>
    <input type="number" step="any" required min="0" max="${r.have}" value="${Math.min(r.have,+r.need.toFixed(6))}"></label></section>`).join('')}
    <label><input type="checkbox" required> 不足分・使用量と原材料のアレルギー表示を確認しました</label>
    <button class="primary" id="setMade">作った</button></form>`)
    $('#cancelUse').onclick=open
    $('form').onsubmit=e=>{
     e.preventDefault()
     const amounts=Array.from(e.target.querySelectorAll('[type=number]'),el=>el.valueAsNumber)
     verified(targets,ok=>commit(()=>recordSet(state,selection.id,targets,+profile.people,amounts,ok),'set'))
    }
   }
   for(const b of main.querySelectorAll('.one'))b.onclick=()=>confirmUse([dishes[+b.dataset.index]])
   if(left.length){
    $('#inventory').onclick=()=>stock(demo)
    $('#batch').onclick=()=>confirmUse(left)
   }
   return true
  }
  if(view==='shopping'&&valid&&left.length){
   const rows=summary(left)
   main.insertAdjacentHTML('afterbegin',`<h1>献立の買い物</h1>${badge}<p>${left.map(r=>r.name).join(' ＋ ')} ・ ${profile.people}人分</p>
    <section>${shoppingList(rows)}${left.map(notes).join('')}</section>${activeLink}<hr><small>以下は単品ごとのリストです</small>`)
   resume()
   return true
  }
  if(view==='home'||view==='menu'){
   const options=generate(state.data,profile,plans)
   const intro=!hasStock?'<div class="empty"><h2>まずは、食材を登録しましょう</h2><p>レシートを読み取ると、手持ちの食材に合わせて献立を提案します。</p><button class="primary" id="emptyScan">レシートを読み取る</button></div>':
    !options.length?'<p>現在の条件で組み合わせられる料理がありません。</p>':
    !options.some(o=>summary(o.dishes).some(r=>r.have))?'<p>使える分量を確認できません。食材名・数量・単位をご確認ください。</p>':''
   if(homeView)session.shown=options[0]?.dishes.map(d=>d.name)||[]
   const html=options.map(({count,dishes:rs},i)=>{
    const title=count?'不足・要確認 '+count+'品目':'買い足し不要'
    const rows=summary(rs),missing=rows.filter(r=>r.missing)
    if(homeView&&i===0)return `<section class="proposal lead">
     <h1>${rs[0].name}</h1>
     <small>${origin(rs[0])}　${title}</small>
     <div class="facts"><b>${profile.people}人分</b><b>${rs.length}品</b><b>${rows.some(r=>r.have)?'在庫を活用':'材料を確認'}</b></div>
     ${rs.slice(1).map(r=>`<div class="courseHead">${plate(r)}<div><small>${origin(r)}</small><b>${r.name}</b></div></div>`).join('')}
     <small class="unknown">アレルギー要確認</small>
     <button class="primary selectSet">${valid?'献立を選択・確認':'献立を見る'}　〉</button>
     <small>${totalTime(rs)}</small><p>${missing.map(r=>esc(status(r))).join('、')||'定量の材料が揃っています'}</p>
     ${rs.map(notes).join('')}</section>`
    return `<section class="proposal"><h2>${title}</h2>
    <small>${rs.length}品 ・ ${totalTime(rs)}</small>
     ${rs.map(r=>`<div class="courseHead">${plate(r)}<div><b>${r.name}</b><small>${origin(r)}</small></div></div>`).join('')}
     <p>${missing.map(r=>esc(status(r))).join('、')||'定量の材料が揃っています'}</p>
     ${rs.map(notes).join('')}<button class="selectSet">材料を確認・変更</button></section>`
   }).join('')
   const checks=hasStock&&profile.pantry?.length?'<details class="sources" id="supply"><summary>常備品の残量確認 ・ '+enough.size+'品確認済み</summary><small>今回の食事に十分なものを選択。調理記録・在庫変更・再読み込みで解除されます。</small><div class="chips">'+profile.pantry.map(n=>'<label><input type="checkbox" value="'+esc(n)+'" '+(enough.has(foodKey(n))?'checked':'')+'><span>'+esc(n)+'</span></label>').join('')+'</div></details>':''
   const anchor=homeView?$('#suggest'):$('#genre').closest('label')
  anchor.insertAdjacentHTML('beforebegin',activeLink+checks+intro+(options.length?(homeView?'':warning)+html:'')+(homeView?'':'<h2>単品から選ぶ</h2>'))
   resume()
   if($('#supply'))$('#supply').onchange=()=>{
    session.confirmed=Array.from(main.querySelectorAll('#supply input:checked'),el=>el.value)
    menu(demo,view,filter)
    $('#supply').open=true
   }
   if(!homeView&&options.length&&!options.some(o=>o.dishes.length===3)&&['主菜','副菜','汁物'].every(type=>pool.some(r=>role(r)===type))){
    anchor.insertAdjacentHTML('beforebegin','<button id="trio">3品の献立を組む</button>')
    $('#trio').onclick=()=>{
     const option=generate(state.data,profile,plans,true)[0]
     if(option&&(!valid||confirm('選択中の献立を切り替えますか？')))saveSelection(option.dishes.map(r=>r.name))
    }
   }
   if($('#emptyScan'))$('#emptyScan').onclick=scan
   main.querySelectorAll('.selectSet').forEach((b,i)=>b.onclick=()=>{
    const names=options[i].dishes.map(r=>r.name)
    if(valid&&names.length===selection.names.length&&names.every((n,k)=>n===selection.names[k])&&left.length)return open()
    if(valid&&!confirm('選択中の献立を新しい献立に切り替えますか？ 調理記録は残ります。'))return
    saveSelection(names)
   })
  }
 }
 tab(homeView?'home':view==='shopping'?'shopping':'menu')
 if(view==='set'){
  if(!setPanel())menu(demo)
  return
 }
 if(view==='log'){
  const rate=(e,i)=>namesOf(e).map((name,j)=>`<label>${esc(name)}
   <select data-log="${state.log.length-1-i}" data-index="${j}">${['未評価','また作りたい','ふつう','控えたい'].map((label,k)=>{
    const value=['',1,0,-1][k]
    return `<option value="${value}" ${e.ratings?.[name]===value?'selected':''}>${label}</option>`
   }).join('')}</select></label>`).join('')
  screen(`<button id="return">献立に戻る</button><h1>調理記録</h1>${badge}
  <section>${last?'<button id="revert">直前の調理を取り消す</button>':'まだ記録はありません。'}</section>
  ${state.log.slice().reverse().map((e,i)=>`<article><small>${new Date(e.time).toLocaleString('ja-JP')} ・ ${e.people}人分</small><h2>${esc(e.name)}</h2>${esc(e.used.join('・'))}${rate(e,i)}</article>`).join('')}`)
  $('#return').onclick=()=>menu(demo)
  main.querySelectorAll('[data-log]').forEach(el=>el.onchange=()=>commit(()=>{
   const out=structuredClone(state),entry=out.log[el.dataset.log]
   const name=namesOf(entry)[el.dataset.index]
   entry.ratings??={}
   if(el.value==='')delete entry.ratings[name]
   else entry.ratings[name]=Number(el.value)
   return out
  },'log'))
  if(last)$('#revert').onclick=()=>commit(()=>undo(state,last.id))
  return
 }
 if(view==='shopping'){
  screen(`<h1>買い物リスト</h1>${badge}<p>${profile.people}人分の不足食材</p>
  ${chosen?`<label>料理を選ぶ<select id="pick">${plans.map(p=>`<option value="${p.recipe.name}" ${chosen===p?'selected':''}>${p.recipe.name}（${origin(p.recipe)}）</option>`).join('')}</select></label>
  <section>${shoppingList(chosen.rows)}${notes(chosen.recipe)}</section>${chosen.recipe.source?attribution(chosen.recipe):''}${warning}`:'対象の料理がありません。'}
  <button id="inventory">食材を確認する</button>`)
  if(chosen)$('#pick').onchange=e=>change(shoppingKey,e.target.value,()=>menu(demo,'shopping'))
  setPanel()
  $('#inventory').onclick=()=>stock(demo)
  return
 }
 screen(`${homeView?cover(stocked?'今夜の献立':'ひびの台所'):''}${badge}<div class="heading">${homeView?'<small>'+esc(profile.priority.join(' / ')||'在庫優先')+'</small>':'<h1>献立を選ぶ</h1>'}${logButton}</div>
 ${homeView?'':'<small>'+profile.people+'人分 ・ '+esc(profile.priority.join(' / ')||'在庫優先')+'　｜　分量を計算できる材料の充足率</small>'}
 ${homeView?'':`<label>料理の絞り込み<select id="genre">${['すべて','大阪市','福井県','海上自衛隊','航空自衛隊','主菜','副菜','汁物','主食','検証用'].map(v=>`<option ${filter===v?'selected':''}>${v}</option>`).join('')}</select></label>`}
 ${profile.allergy?.trim()?'<small class="warn">アレルギー情報が不足する公開レシピは除外しています。</small>':''}
 ${homeView||list.length?'':'表示できる料理がありません。'}
 ${list.map(({recipe,rows},i)=>{
  const missing=rows.filter(r=>r.missing),pct=Math.round(100*(1-missing.length/Math.max(1,rows.filter(r=>!r.water).length)))
  return `<article class="meal ${i===0&&homeView?'featured':''}">${plate(recipe)}<div class="info">
  <small>${origin(recipe)}　・　${profile.people}人分</small>
  <h2>${recipe.name}</h2><div class="meter"><progress max="100" value="${pct}"></progress><b>定量分 ${pct}%</b></div>
  <p>${missing.map(status).join('、')||'定量の材料は揃っています'}</p>${notes(recipe)}
  <small class="unknown">${allergyLabel(recipe)}</small>
  <button class="detail">材料と作り方を見る</button></div></article>`
 }).join('')}
 ${homeView?'<button class="primary" id="suggest">単品レシピも見る</button><button id="start">レシートを読み取る</button>':'<button id="inventory">在庫を確認・修正</button>'}
 ${homeView&&!stocked?'':warning}`)
 $('#records').onclick=()=>menu(demo,'log')
 setPanel()
 if(homeView&&$('#emptyScan'))$('#start').hidden=true
 if($('#genre'))$('#genre').onchange=e=>menu(demo,'menu',e.target.value)
 if(homeView){
  $('#suggest').onclick=()=>menu(demo)
  $('#start').onclick=scan
 }else $('#inventory').onclick=()=>stock(demo)
 main.querySelectorAll('.detail').forEach((button,index)=>button.onclick=async()=>{
  const {recipe,rows}=list[index],id=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
  const shopping=rows.filter(r=>r.missing)
  try{await write(()=>save(shoppingKey,recipe.name))}catch(e){return alert(e.message)}
  screen(`<button id="return">戻る</button>${badge}${plate(recipe)}<h1>${recipe.name}</h1><p>${origin(recipe)} ・ ${profile.people}人分</p>
  ${attribution(recipe)}<p class="warn">${allergyLabel(recipe)}。原材料不明の商品や複合調味料は、使用前にアレルギー表示を確認してください。</p><section><b>買い物リスト</b>
  ${shoppingList(rows)}${notes(recipe)}</section>
  <details class="sources"><summary>外部サイトでレシピを探す</summary><p>別タブで開きます。個別の料理ページではありません。材料・分量は取り込まれません。</p>
  ${links(recipe.name)}<button type="button" id="external">外部レシピで使った食材を記録</button></details>
  <button id="inventory">在庫量・単位を修正</button>
  <h2>今回の在庫使用量</h2><small>購入日が古い順に減算します。数量不明・単位違いは対象外です。別途用意した分は入力せず、実際に在庫から使う分だけ指定してください。</small>
  <form>${rows.map((r,k)=>r.water?'<small>'+status(r)+'</small><input type="number" hidden value="0">':`<section><b>${r.food}　必要量 ${recipe.parts[k].size||''}${formatAmount(r.need)}${r.unit}</b>
  <small>減算可能 ${r.have}${r.unit}${r.confirmed?' ／ 常備分は確認済み':r.unknown?' ＋ 要確認分あり':''}　${r.usable.map(l=>esc(l.zone)+' '+l.amount+r.unit).join('、')}</small>
  <label>使用量（${r.unit}）<input type="number" required step="any" min="0" max="${r.have}" value="${Math.min(+r.need.toFixed(6),r.have)}"></label></section>`).join('')}
  ${recipe.source?'<label><input type="checkbox" required> 原資料・アレルギー表示と実際の使用量を確認しました</label>':''}
  ${shopping.length?'<label><input type="checkbox" required> 不足分と実際の使用量を確認しました</label>':''}
  <button class="primary" id="made" ${rows.some(r=>r.have)?'':'disabled'}>作った</button></form>`)
  $('#return').onclick=()=>menu(demo,view,filter)
  $('#external').onclick=()=>{
   const available=new Map()
   for(const l of lots(state.data)){
    if(!l.unit||!l.amount)continue
    const key=JSON.stringify([l.food,l.unit])
    const part=available.get(key)??{food:l.food,unit:l.unit,n:0}
    part.n+=l.amount;available.set(key,part)
   }
   const parts=[...available.values()]
   screen(`<button id="return">献立に戻る</button>${badge}<h1>使った食材を記録</h1>
   <p>外部レシピの分量は連動しません。実際に使った総量だけ入力してください。空欄は減算しません。</p>
   <p class="warn">外部の原材料やアレルギーは判定できません。分量不明の在庫は対象外です。</p>
   <button id="inventory">在庫を確認・修正</button>
   <form><label>料理名<input name="title" required value="${recipe.name}"></label>
   ${parts.map(p=>`<label>${esc(p.food)} （在庫 ${p.n}${esc(p.unit)}）<input type="number" step="any" min="0" max="${p.n}" placeholder="使用量（${esc(p.unit)}）"></label>`).join('')||'<p>減算できる在庫がありません。</p>'}
   <p id="used"></p><label><input type="checkbox" required> 使用食材と分量を確認しました</label>
   <button id="manual" class="primary" disabled>作った</button></form>`)
   $('#inventory').onclick=()=>stock(demo)
   $('#return').onclick=()=>menu(demo)
   const amounts=()=>Array.from(main.querySelectorAll('[type=number]'),el=>Number(el.value))
   $('form').oninput=()=>{
    const used=amounts().map((v,i)=>v>0?parts[i].food+' '+v+parts[i].unit:'').filter(Boolean)
    $('#used').textContent=used.join('、')
    $('#manual').disabled=!used.length
   }
   $('form').onsubmit=e=>{
    e.preventDefault()
    const name=$('[name=title]').value.trim(),values=amounts()
    if(name){
     const external={name:'外部参照 ・ '+name,parts}
     verified([external],ok=>commit(()=>cook(state,external,+profile.people,values,id,{repeatOK:ok})))
    }
   }
  }
  $('#inventory').onclick=()=>stock(demo)
  $('form').onsubmit=e=>{
   e.preventDefault()
   const amounts=Array.from(e.target.querySelectorAll('[type=number]'),el=>el.valueAsNumber)
   verified([recipe],ok=>commit(()=>recordSingle(state,recipe,+profile.people,amounts,id,ok)))
  }
 })
}
function historyEditor(demo){
 const memory=kitchen(demo).memory||[]
 screen(`<button id="return">戻る</button><h1>判定履歴</h1><p>架空データ ・ 次回の読み取りから反映</p>
 ${memory.map(m=>`<article><b>${esc(m.store)}</b><small>${esc(m.original)}</small>
 <label>確定名<input value="${esc(m.name)}"></label><label>分類<select>${categories.map(c=>`<option ${m.category===c?'selected':''}>${c}</option>`).join('')}</select></label>
 <div class="row actions"><button class="change">変更を保存</button><button class="forget">履歴を削除</button></div></article>`).join('')||'履歴はありません。'}`)
 $('#return').onclick=()=>scan()
 main.querySelectorAll('article').forEach((a,index)=>{
  const update=async remove=>{
   const name=a.querySelector('input').value.trim()
   if(!remove&&!name)return alert('商品名を入力してください')
   await write(async()=>{
    const fresh=kitchen(demo)
    if(JSON.stringify(fresh.memory)!==JSON.stringify(memory))return alert('履歴が変更されています')
    if(remove)fresh.memory.splice(index,1)
    else Object.assign(fresh.memory[index],{name,category:a.querySelector('select').value})
    await save(keyFor(demo),fresh)
   }).catch(e=>alert(e.message))
   historyEditor(demo)
  }
  a.querySelector('.change').onclick=()=>update(false)
  a.querySelector('.forget').onclick=()=>update(true)
 })
}
function reviewer(rows,source,demo){
 const memory=kitchen(demo).memory||[],store=$('[name=store]')
 const active=()=>Array.from(rows.children).filter(a=>!a.excluded)
 rows.insertAdjacentHTML('beforebegin','<p id="progress"></p><button type="button" id="all">対象を一括確認</button>')
 $('#add').insertAdjacentHTML('afterend','<section><div id="bill"></div><label id="accept" hidden><input type="checkbox"> 差額・不明点を原文で確認しました</label></section><small>店舗名・原文と確定内容はこのブラウザの判定履歴に保存されます。</small>')
 function refresh(){
  const list=active()
  $('#progress').textContent='確認済み '+list.filter(a=>a.done).length+' / '+list.length+'件 ・ 除外 '+(rows.children.length-list.length)+'件'
  const bill=reconcile(source,list.map(a=>{const v=a.querySelector('[name=price]').value;return v===''?null:+v}))
  $('#bill').textContent='商品計 '+bill.sum+'円（入力分） ・ '+Object.entries(bill.sums).map(([k,v])=>k+' '+(v==null?'記載なし':v+'円')).join(' ・ ')+(bill.check?' ／ 要確認 '+(bill.uncertain?'金額情報が不足・不明':'支払差額 '+bill.diff+'円（小計も確認）'):' ／ 一致')
  $('#bill').className=bill.check?'warn':''
  $('#accept').hidden=!bill.check
  $('#accept input').checked=false
 }
 $('#all').onclick=()=>{for(const a of active()){a.done=true;a.paint()}refresh()}
 store.oninput=()=>{for(const a of rows.children)a.applyHistory();refresh()}
 function attach(a,i){
  const choices=candidates(i.raw)
  const input=k=>a.querySelector('[name='+k+']')
  const choose=(name,category)=>{
   input('name').value=name;input('category').value=category
   input('include').checked=categories.indexOf(category)<3
  }
  const panel=a.querySelector('.options')
  a.paint=()=>{
   const v=k=>input(k).value
   a.querySelector('.state').textContent=(a.excluded?'除外中':a.done?'確認済み':'未確認')+' ・ '+v('name')+' ／ '+v('category')+' ／ '+(v('quantity')?v('quantity')+v('countUnit'):'数量不明')+' ／ '+(v('weight')?v('weight')+v('unit'):'重量不明')+' ／ '+(v('price')?v('price')+'円':'金額不明')+(input('include').checked?' ・ 在庫対象':' ・ 在庫対象外')+(a.learned?'（判定履歴）':'')
   a.querySelector('.ok').textContent=a.done?'確認を戻す':'確認'
   a.querySelector('.ok').disabled=!!a.excluded
   a.querySelector('.skip').textContent=a.excluded?'復帰':'除外'
   panel.hidden=!!(a.done||a.excluded||a.learned)
   if(a.done||a.excluded)a.querySelector('details').open=false
  }
  if(choices.length){
   panel.innerHTML='<small>識別用イラスト（実商品ではありません）</small>'+choices.map(c=>`<button type="button">${picture(c)}${c}</button>`).join('')
   panel.querySelectorAll('button').forEach((b,j)=>b.onclick=()=>{
    choose(choices[j],categories[0]);a.manual=true;a.done=true;a.paint();refresh()
   })
  }else if(i.category===categories[5])panel.textContent='候補なし・不明。必要に応じて編集してください。'
  a.applyHistory=()=>{
   const previous=recall(memory,store.value,i.raw)
   panel.querySelector('.prior')?.remove()
   if(previous){
    const b=document.createElement('button')
    b.type='button';b.className='prior'
    b.textContent='前回の候補を選ぶ ・ '+previous.name+'（'+previous.category+'）'
    b.onclick=()=>{choose(previous.name,previous.category);a.manual=true;a.learned=true;a.done=true;a.paint();refresh()}
    panel.prepend(b)
   }
   a.learned=false
   a.done=false;a.paint()
  }
  a.applyHistory()
  a.querySelector('.ok').onclick=()=>{a.done=!a.done;a.paint();refresh()}
  a.querySelector('.skip').onclick=()=>{
   a.excluded=!a.excluded;a.done=false
   a.querySelectorAll('input,select').forEach(el=>el.disabled=a.excluded)
   a.querySelector('details').hidden=a.excluded
   a.paint();refresh()
  }
  a.oninput=e=>{
   if(['name','category'].includes(e.target.name)){a.manual=true;a.learned=false}
   a.done=false;a.paint();refresh()
  }
  a.addEventListener('change',()=>{a.paint();refresh()})
  refresh()
 }
 refresh()
 return {active,attach}
}
function scan(){
 tab('scan')
 screen(`<h1>レシートを読み取る</h1>
 <p>「写真」で架空レシートの文字を選択してコピーします。実際の購入情報や個人情報は入力しないでください。</p>
 <button id="pasteReceipt" class="primary">コピーした文字を貼り付ける</button>
 <small role="status" aria-live="polite"></small>

 <label>認識済みテキストの貼り付け・手入力<textarea autocorrect="off" spellcheck="false" placeholder="長押ししてペースト。商品と金額を1行ずつ"></textarea></label>
 <label><input type="checkbox" id="fiction"> 架空のテストデータであることを確認しました</label>
 <button class="primary" id="check">内容を確認する</button>
 <button id="example">架空サンプルを入力</button><button id="memory">判定履歴</button>`)
 $('#memory').onclick=()=>historyEditor(true)
 const box=$('textarea'),status=$('[role=status]'),check=$('#check'),fiction=$('#fiction')
 box.oninput=()=>{fiction.checked=false;status.textContent=''}

 $('#pasteReceipt').onclick=async()=>{
  try{
   const text=await navigator.clipboard.readText()
   if(!text.trim())throw Error()
   if(box.value&&!confirm('入力済みの文字を置き換えますか？'))return
   fiction.checked=false;box.value=text.replace(/\r\n?|[\u2028\u2029]/g,'\n')
   status.textContent='貼り付けました。商品名と金額の改行を確認してください。'
  }catch{
   box.focus()
   status.textContent='入力欄を長押しして「ペースト」を選んでください。'
  }
 }
 $('#example').onclick=()=>{box.value=sample;fiction.checked=true;status.textContent='架空サンプルを入力しました。'}
 check.onclick=async()=>{
  if(!fiction.checked){status.textContent='架空データの確認欄にチェックしてください。';fiction.focus();return}

  status.classList.remove('warn')
  if(!box.value.trim()){status.classList.add('warn');status.textContent='架空レシートの文字を貼り付けてください。';return}
  status.setAttribute('aria-busy','true')
  const lines=box.value.split('\n').map(text=>({text}))
  check.disabled=true;status.textContent='解析中…'
  const source=box.value
  box.disabled=true
  try{
   const id=await fingerprint(lines)

   if(check.isConnected)confirmReceipt(parse({lines}),id,true,source)
  }catch{status.classList.add('warn');status.textContent='解析に失敗しました。原文と改行を確認してください。'}
  finally{status.removeAttribute('aria-busy');check.disabled=false;box.disabled=false}
 }
}
function confirmReceipt(r,id,demo,source){
 screen(`<h1>読み取り内容の確認</h1><p class="warn">架空サンプル専用 ・ 店舗名、金額、分量を確認してください。空欄は不明として保存します。</p>
 <button id="back">原文に戻る</button><form><label>店舗名<input name="store" value="${esc(r.store)}"></label><label>購入日<input type="date" name="date" value="${r.date}"></label>
 ${r.unparsed.length?'<p class="warn">未解析の行<br>'+r.unparsed.map(esc).join('<br>')+'</p>':''}
 <div id="rows"></div><button type="button" id="add">＋ 商品を追加</button>
 <p role="alert"></p><button class="primary">一括確定して架空データに登録</button></form>`)
 $('#back').onclick=()=>{scan(true);$('textarea').value=source;$('#fiction').checked=true}
 const rows=$('#rows')
 const review=reviewer(rows,source,demo)
 const originalKeys=signature(r.items)
 if(historyFor(demo).some(old=>old.id!==id&&similarReceipt(old,r))){
  rows.insertAdjacentHTML('beforebegin','<p class="warn">同じ購入日で商品と金額が似たレシートがあります。二重登録でないか確認してください。</p>')
 }
 function add(i){
  const a=document.createElement('article')
  const field=(key,title,attrs='')=>`<label>${title}<input name="${key}" value="${esc(i[key])}" ${attrs}></label>`
  a.innerHTML=`<small>原文　${esc(i.original||'手入力')}</small><small>${i.unitPrice==null?'':'読取単価 '+i.unitPrice+'円 ・ '}${esc(i.review?.join('・'))}</small>
  <b class="state"></b><div class="options"></div><details ${i.original?'':'open'}><summary>商品名・数量・重量などを編集</summary>
  ${field('name','商品名','required')}
  ${zoneField(i)}
  <label>分類<select name="category">${categories.map(c=>`<option ${i.category===c?'selected':''}>${c}</option>`).join('')}</select></label>
  <div class="row">${field('quantity','数量','type="number" min="1"')}${field('countUnit','数量単位')}</div>
  <div class="row">${field('weight','重量','type="number" min="0" step="any"')}<label>重量単位<select name="unit"><option></option><option>g</option><option>kg</option></select></label></div>
  ${field('price','行の金額（円）','type="number" min="0"')}
  <label><input name="include" type="checkbox" ${categories.indexOf(i.category)<3?'checked':''}> 在庫に含める</label>
  </details><div class="row actions"><button type="button" class="ok">確認</button><button type="button" class="skip">除外</button></div>`
  a.querySelector('[name=unit]').value=i.unit||''
  a.querySelector('[name=category]').onchange=e=>a.querySelector('[name=include]').checked=e.target.selectedIndex<3
  a.querySelector('[name=name]').onchange=e=>{
   const select=a.querySelector('[name=category]')
   if(select.value===categories[5]){
    select.value=identify(e.target.value).category
    select.dispatchEvent(new Event('change'))
   }
  }
  a.source=i
  rows.append(a)
  review.attach(a,i)
 }
 r.items.forEach(add)
 $('#add').onclick=()=>add({category:categories[5]})
 $('form').onsubmit=async e=>{
  e.preventDefault()
  try{
   if(!$('#accept').hidden&&!$('#accept input').checked)throw Error('金額の照合結果を確認してください。')
   const f=new FormData(e.target),items=review.active().map(a=>{
    const item={raw:a.source.raw,original:a.source.original,unitPrice:a.source.unitPrice??null}
    for(const el of a.querySelectorAll('input,select'))item[el.name]=el.type==='checkbox'?el.checked:el.type==='number'?(el.value===''?null:Number(el.value)):el.value.trim()||null
    if(!item.name||((item.weight===null)!==(item.unit===null)))throw Error('商品名を入力し、重量と重量単位はセットで指定してください。')
    item.raw??=item.name
    return item
   })
   if(!items.length)throw Error('商品を追加してください。')
   const receipt={id,store:f.get('store'),date:f.get('date'),items,purchase:structuredClone(items),signature:originalKeys}
   const commit=()=>{
    const state=kitchen(demo)
    state.data=register(state.data,receipt)
    learn(state.memory??=[],receipt.store,items.filter((item,j)=>review.active()[j].manual||(!candidates(item.raw).length&&!recall(state.memory,receipt.store,item.raw))))
    return save(keyFor(demo),state)
   }
   await write(commit)

   stock(demo)
  }catch(err){$('[role=alert]').textContent=err.message}
 }
}
async function start(){
db=await openStore();prepareOffline()
$('#settings').onclick=setup
$('#home').onclick=home
$('#scan').onclick=scan
$('#stock').onclick=()=>stock(currentDemo)
$('#menu').onclick=()=>menu(currentDemo)
$('#shopping').onclick=()=>menu(currentDemo,'shopping')
if(read('profile'))home();else setup()
document.body.dataset.ready='yes'
}
start().catch(()=>{
 $('nav').hidden=true
 main.innerHTML='<h1>保存データを開けません</h1><p>データの初期化はしていません。空き容量とブラウザの保存設定をご確認ください。</p><button>再読み込み</button>'
 $('main button').onclick=()=>location.reload()
})

