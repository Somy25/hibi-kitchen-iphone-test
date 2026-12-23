const keys=['profile','sample','sampleDish']
const invalid='保存内容が正しくありません。'
const check=ok=>{if(!ok)throw Error(invalid)}
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const text=v=>typeof v==='string'
const strings=v=>Array.isArray(v)&&v.every(text)
const natural=v=>Number.isSafeInteger(v)&&v>=0
const fields=(x,names)=>check(names.every(k=>x[k]==null||text(x[k])))
function safe(v,depth=0){
 check(depth<24)
 if(typeof v==='number')check(Number.isFinite(v))
 if(v&&typeof v==='object')for(const [key,value] of Object.entries(v)){
  check(!['__proto__','constructor','prototype'].includes(key))
  safe(value,depth+1)
 }
}
function item(i){
 check(object(i)&&text(i.name)&&i.name.trim()&&typeof i.include==='boolean')
 fields(i,['zone','category','original','unit','countUnit','raw'])
 for(const k of ['quantity','weight','price','unitPrice'])check(i[k]==null||Number.isFinite(i[k])&&i[k]>=0)
 check(i.version==null||natural(i.version))
 check(i.deleted==null||typeof i.deleted==='boolean')
}
function kitchen(value){
 const s=Array.isArray(value)?{data:value,log:[]}:value
 check(object(s)&&Array.isArray(s.data)&&Array.isArray(s.log))
 const receipts=new Map()
 for(const r of s.data){
  check(object(r)&&text(r.id)&&r.id&&!receipts.has(r.id)&&Array.isArray(r.items)&&r.items.length)
  fields(r,['store','date'])
  r.items.forEach(item)
  if(r.purchase!=null){check(Array.isArray(r.purchase));r.purchase.forEach(item)}
  if(r.signature!=null)check(strings(r.signature))
  receipts.set(r.id,r)
 }
 if(s.memory!=null){
  check(Array.isArray(s.memory))
  for(const m of s.memory){
   check(object(m)&&text(m.raw)&&text(m.name)&&text(m.category))
   fields(m,['store','original'])
  }
 }
 if(s.selection!=null)check(text(s.selection.id)&&strings(s.selection.names))
 for(const e of s.log){
  check(object(e)&&text(e.id)&&text(e.name)&&strings(e.used)&&Array.isArray(e.changes)&&Number.isFinite(e.time))
  check(natural(+e.people)&&+e.people>0)
  if(e.dishNames!=null)check(strings(e.dishNames))
  if(e.ratings!=null)check(object(e.ratings)&&Object.values(e.ratings).every(n=>[-1,0,1].includes(n)))
  for(const c of e.changes){
   check(object(c)&&natural(c.index)&&receipts.get(c.id)?.items[c.index]&&natural(c.version))
   item(c.before)
  }
 }
}
function validate(data){
 safe(data)
 check(object(data)&&Object.keys(data).every(k=>keys.includes(k)))
 const p=data.profile
 if('profile' in data){
  check(object(p)&&(text(p.people)||typeof p.people==='number')&&natural(+p.people)&&+p.people>0&&strings(p.priority))
  fields(p,['likes','allergy'])
  check(!('pantry' in p)||strings(p.pantry))
  check([...(p.pantry||[]),...p.priority].every(s=>!/[<>&"]/.test(s)))
 }
 if('sample' in data)kitchen(data.sample)
 fields(data,['sampleDish'])
 return data
}
export async function openStore(){
 const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open('hibi-iphone-test:'+new URL('.',location.href).pathname,1)
  req.onupgradeneeded=()=>req.result.createObjectStore('state')
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>resolve(req.result)
 })
 db.onversionchange=()=>db.close()
 let current
 // Initialization and all writes are atomic.
 function transact(update){
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('state','readwrite'),store=tx.objectStore('state')
   let next,error
   tx.oncomplete=()=>{current=next;resolve()}
   tx.onabort=()=>reject(error||Error('端末への保存に失敗しました。空き容量を確認してください。'))
   const req=store.get('current')
   req.onsuccess=()=>{
    try{
     const old=req.result
     if(!update){
      if(old!==undefined){
       check(natural(old.rev))
       validate(old.data)
       next=old
       return
      }
      next={rev:0,data:{}}
     }else{
      if(old?.rev!==current.rev)throw Error('別の画面で更新されました。再読み込みしてください。')
      next={rev:old.rev+1,data:validate(update(old.data))}

     }
     store.put(next,'current')
    }catch(e){error=e;tx.abort()}
   }
  })
 }
 await transact()
 return {
  read:key=>structuredClone(current.data[key]??null),

  set:(key,value)=>transact(data=>({...data,[key]:value})),
 }
}
