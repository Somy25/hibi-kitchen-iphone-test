import {compact} from './parser.js'
const options=[
 [/^(国産)?(キノコ|きのこ|茸)$/,['しめじ','しいたけ','えのき']],
 [/^(国産)?(芋|イモ|いも)$/,['じゃがいも','さつまいも','里芋']],
 [/^(国産)?(ネギ|ねぎ|葱)$/,['長ねぎ','小ねぎ']],
 [/^(国産)?(トマ|とま|トマト類)$/,['トマト','ミニトマト']]
]
export function candidates(raw){
 return options.find(([pattern])=>pattern.test(compact(raw||'')))?.[1]??[]
}
// 独自の識別用ピクトグラム
export function picture(name){
 const cap=(x,y,s,color)=>'<g transform="translate('+x+' '+y+') scale('+s+')"><path fill="#edd5a9" d="M-3 0h6l2 15h-10Z"/><path fill="'+color+'" d="M-12 1a12 10 0 0 1 24 0Z"/></g>'
 const oval=(x,y,rx,ry,color)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+color+'"/>'
 const leek='<path stroke="#44905c" stroke-width="6" d="M14 29L29 4M22 16L19 3M23 15L36 9"/><path stroke="#d4dfad" stroke-width="8" d="M7 38L20 18"/>'
 const tomato='<circle r="13" fill="#dd4931"/><path fill="#39704e" d="M0 -9l-9 -4 7 0 2 -5 2 5h7Z"/>'
 const art={
  しいたけ:cap(20,16,1.3,'#885238'),
  しめじ:cap(11,20,.76,'#a87958')+cap(29,19,.76,'#a87958')+cap(20,25,.8,'#80533c'),
  えのき:[9,16,23,30].map(x=>'<path stroke="#d4b385" stroke-width="4" d="M'+x+' 10V35"/>'+oval(x,9,4,5,'#edcf99')).join(''),
  じゃがいも:oval(20,21,18,13,'#d8a85f')+oval(12,17,2,2,'#906132')+oval(23,26,2,2,'#906132'),
  さつまいも:'<g transform="rotate(-40 20 20)">'+oval(20,20,21,9,'#95435a')+oval(35,20,5,7,'#f7cc64')+'</g>',
  里芋:oval(20,20,13,17,'#956447')+'<path stroke="#d7ab82" fill="none" d="M9 12Q20 18 31 12M7 21Q20 27 33 21M11 30Q20 35 29 30"/>',
  長ねぎ:leek,小ねぎ:[0,9,18].map(x=>'<g transform="translate('+x+' 6) scale(.58 .82)">'+leek+'</g>').join(''),
  トマト:'<g transform="translate(20 22)">'+tomato+'</g>',
  ミニトマト:['11 14','28 15','19 30'].map(x=>'<g transform="translate('+x+') scale(.58)">'+tomato+'</g>').join('')
 }
 return '<svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">'+art[name]+'</svg>'
}
export function recall(memory,store,raw){
 if(!raw||!compact(store))return
 return memory.find(m=>compact(m.store)===compact(store)&&compact(m.raw)===compact(raw))
}
export function learn(memory,store,items){
 if(!compact(store))return
 for(const i of items){
  if(!i.original||!i.raw||i.category==='判定不能')continue
  const value={store,raw:i.raw,original:i.original,name:i.name,category:i.category}
  const old=recall(memory,store,i.raw)
  if(old)Object.assign(old,value)
  else memory.push(value)
 }
}
export function reconcile(source,prices){
 const lines=source.split('\n').map(s=>compact(s).replace(/[,¥円]/g,''))
 const sums={割引:0,小計:null,税額:null,支払合計:null}
 let uncertain=false,inner=false
 for(const line of lines){
  const key=/値引|割引|クーポン|値下/.test(line)?'割引':/小計/.test(line)?'小計':
    /^(?:内税|外税|消費税|税額|うち消費税|内消費税)/.test(line)?'税額':
    /^(?:お?支払合計|税込合計|総合計|合計|総計|お会計)/.test(line)?'支払合計':null
  if(!key)continue
  const n=line.match(/(\d+)\)?$/)
  if(!n){uncertain=true;continue}
  if(key==='税額'&&/内|うち/.test(line))inner=true
  if(key==='小計'||key==='支払合計'){
   if(sums[key]!=null&&sums[key]!==+n[1])uncertain=true
   sums[key]=+n[1]
  }else sums[key]= (sums[key]??0)+Number(n[1])
 }
 const sum=prices.reduce((a,b)=>a+b,0),net=sum-sums.割引
 const subtotal=sums.小計,total=sums.支払合計,tax=sums.税額??0
 if(prices.includes(null)||total===null||net<0)uncertain=true
 const pre=subtotal===sum&&sums.割引>0
 const diff=total===null?null:total-(net+(inner?0:tax))
 const mismatch=(subtotal!=null&&subtotal!==net&&!pre)||diff!==0||tax>total
 return {sums,sum,net,diff,check:uncertain||mismatch,uncertain}
}
