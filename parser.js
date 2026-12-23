export const categories=['調理用食材','調味料','加工食品','調理対象外の商品','日用品','判定不能']
const rules=[
 /トマト|にんじん|玉ねぎ|じゃがいも|キャベツ|大根|鶏|牛肉|豚|卵|鮭|白菜|豆腐|もやし|米|バナナ|りんご|牛乳|きゅうり/,
 /しょうゆ|みそ|砂糖|塩|こしょう|酢|油|ケチャップ|ソース|マヨネーズ/,
 /ハム|パン|納豆|冷凍|餃子|弁当|ウインナー|缶詰|ヨーグルト|チーズ/,
 /お茶|ジュース|チョコ|菓子|コーヒー|天然水|アイス/,
 /洗剤|ティッシュ|トイレット|シャンプー|ラップ|スポンジ|歯ブラシ|レジ袋|石けん|石鹸|ソープ|ペーパー|漂白剤|柔軟剤|歯磨|ごみ袋|ゴミ袋|アルミホイル|マスク|タオル|除菌|ボディケア/
]
// 複合商品では原材料より製品の種類を優先する
const families=[
 [3,/緑茶|紅茶|麦茶|烏龍茶|炭酸水|飲料|ドリンク|サイダー|スナック|クッキー|ビスケット|せんべい|ポテトチップ|プリン|ゼリー/],
 [2,/缶$|水煮缶|うどん|そば|ラーメン|パスタ|麺|ソーセージ|ベーコン|かまぼこ|ちくわ|漬物|キムチ|油揚げ|コロッケ|唐揚げ|惣菜|サラダチキン/],
 [1,/みりん|だし|コンソメ|ドレッシング|マヨネーズ|つゆ|たれ|タレ|ポン酢|胡椒|香辛料|スパイス|わさび|マスタード/],
 [0,/ほうれん草|ホウレン草|小松菜|レタス|ブロッコリー|ピーマン|かぼちゃ|なす|ナス|ねぎ|ネギ|にら|ごぼう|さつまいも|里芋|れんこん|にんにく|しょうが|生姜|きのこ|しめじ|しいたけ|椎茸|えのき|舞茸|まいたけ|エリンギ|みかん|いちご|ぶどう|オレンジ|レモン|アボカド|牛(?:切|こま|バラ|もも|ロース)|ひき肉|挽肉|さば|サバ|まぐろ|マグロ|たら切|サーモン|えび|エビ|あさり|わかめ|小麦粉|片栗粉/]
]
export const compact=s=>s.normalize('NFKC').replace(/\s/g,'')
export function identify(raw){
 const name=compact(raw).replace(/^トマ卜$/,'トマト').replace(/人参|ニンジン/g,'にんじん').replace(/玉葱|タマネギ/g,'玉ねぎ')
 .replace(/若鶏モモ|鶏モモ|鶏もも肉/g,'鶏もも').replace(/豚コマ/g,'豚こま').replace(/醤油|ショウユ/g,'しょうゆ').replace(/味噌/g,'みそ').replace(/玉子/g,'卵').replace(/とまと/g,'トマト')
 .replace(/鶏ムネ/g,'鶏むね').replace(/^マヨ$/,'マヨネーズ')
 const index=[4,3,2,1,0].find(i=>rules[i].test(name)||families.some(([group,re])=>group===i&&re.test(name)))
 return {name,category:categories[index??5]}
}
function detail(text){
 const s=text.normalize('NFKC').trim().replace(/,/g,'')
 const q='(\\d+)\\s*(点|個|袋|本|パック|枚|箱|束)?'
 const price='(?:@|単価|¥)\\s*(\\d+)円?'
 const total='(?:\\s+¥?(\\d+)円?)?$'
 const forward=s.match(new RegExp('^'+q+'\\s*[×xX*]?\\s*'+price+total))
 const reverse=s.match(new RegExp('^(?:@|単価|¥)?(\\d+)円?\\s*[×xX*]\\s*'+q+total))
 if(!forward&&!reverse)return null
 const [,qty,unit,each,sum]=forward??[null,reverse[2],reverse[3],reverse[1],reverse[4]]
 if(+qty<1)return null
 return {quantity:+qty,countUnit:unit??null,unitPrice:+each,price:sum==null?null:+sum}
}
export function parse({lines}){
 const result={store:'',date:'',items:[],unparsed:[]}
 for(let index=0;index<lines.length;index++){
  const {text}=lines[index]
  const original=text.trim()
  let s=compact(original)
  if(!s)continue
  const date=s.match(/(20\d\d)[年./-](\d{1,2})[月./-](\d{1,2})/)
  if(date){
   const iso=date.slice(1).map(n=>n.padStart(2,'0')).join('-')
   if(!isNaN(Date.parse(iso))&&new Date(iso).toISOString().startsWith(iso))result.date=iso
   else result.unparsed.push(text)
   continue
  }
  if(/値引|割引|割戻|クーポン|OFF|小計|合計|総計|消費税|税額|対象額|お預|預り|お釣|釣銭|ポイント|お買上|支払|カード|^([※*¥￥]*[-−△▲]|内税|外税|税抜|税込|軽減|現金|TEL|電話|住所|レシート|領収|登録番号|おつり|計\d)|\d+%対象/i.test(s))continue
  if(/税金|税込計|お会計|お支払|値下|割り引|割引|^税\d|^税\(|^お買い上げ|^釣り|^総額|^割戻/.test(s))continue
  const price=original.normalize('NFKC').match(/[¥￥]?\s*([\d,]+)\s*円?\s*[*※軽]?$/)
  if(detail(original)){result.unparsed.push(original);continue}
  const next=lines[index+1]?.text
  if(next&&!/店$|スーパー|マート|市場|ストア|食品館/.test(s)&&/[ぁ-んァ-ヶ一-龠a-z]/i.test(s)){
   const third=lines[index+2]?.text??''
   let d=detail(next),used=1
   if(!d&&/^\d+(点|個|袋|本|パック|枚|箱|束)$/.test(compact(next))&&/^(単価|@|¥)/.test(compact(third))){
    d=detail(next+' '+third);used=2
   }
   if(d&&(!price||d.price===null)){
    const raw=(price?original.slice(0,price.index):original).replace(/^[※*●]\s*/,'').trim()
    if(!raw){result.unparsed.push(original);continue}
    if(price)d.price=Number(price[1].replaceAll(',',''))
    const amount=compact(lines[index+used+1]?.text??'').match(/^¥?([\d,]+)円?$/)
    if(d.price===null&&amount){d.price=Number(amount[1].replaceAll(',',''));used++}
    const product=identify(raw),review=['重量不明']
    if(product.category===categories[5])review.push('商品名・分類')
    if(d.price===null||d.quantity*d.unitPrice!==d.price)review.push('単価・行金額を確認')
    result.items.push({...product,...d,raw,original:lines.slice(index,index+used+1).map(l=>l.text).join('\n'),weight:null,unit:null,review})
    index+=used
    continue
   }
  }
  if(!price||!/\d/.test(price[1])){
   if(!result.store&&!result.items.length&&/店$|マート|スー[パバ]ー|市場|ストア|食品館/.test(s))result.store=s
   else result.unparsed.push(original)
   continue
  }
  const prefix=original.normalize('NFKC').trim().replace(/[¥￥]?\s*[\d,]+\s*円?\s*[*※軽]?$/,'').trim()
  let raw=prefix.replace(/^[※*●]\s*/,'')
  let quantity=null,weight=null,unit=null,countUnit=null
  const review=[]
  for(let i=0;i<2;i++){
   const m=raw.match(/(\d+(?:\.\d+)?)\s*(kg|g|個|点|袋|本|パック|枚|箱|束)$|(?:[×xX*]|>\s*<)\s*(\d+)$/i)
   if(!m)break
   if(/^(kg|g)$/i.test(m[2])){
    weight=Number(m[1]);unit=m[2].toLowerCase()
   }else{
    quantity=Number(m[1]??m[3]);countUnit=m[2]??null
   }
   raw=raw.slice(0,m.index).trim()
  }
  if(!raw||!/[ぁ-んァ-ヶ一-龠a-z]/i.test(raw)){result.unparsed.push(original);continue}
  const product=identify(raw)
  if(product.category===categories[5])review.push('商品名・分類')
  if(quantity===null)review.push('数量不明')
  if(weight===null)review.push('重量不明')
  if(/[0-9卜]|[OIl]\d/.test(raw)||weight!==null&&quantity!==null)review.push('表記・分量')
  result.items.push({...product,raw,original,quantity,countUnit,weight,unit,price:Number(price[1].replaceAll(',','')),review})
 }
 result.review=['店舗名','購入日'].filter((_,i)=>![result.store,result.date][i])
 return result
}
export async function fingerprint(lines){
 const content=lines.map(l=>compact(l.text)).filter(Boolean).join('\n')
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(content))),n=>n.toString(16).padStart(2,'0')).join('')
}
export function register(state,receipt){
 if(state.some(r=>r.id===receipt.id))throw Error('この読み取り内容は登録済みです。')
 return [...state,receipt]
}
export function signature(items){
 return items.filter(i=>i.price!=null).map(i=>compact(i.raw||i.name)+'|'+i.price)
}
export function similarReceipt(old,current){
 if(!current.date||old.date!==current.date)return false
 const a=old.signature??signature(old.items),b=signature(current.items)
 const remaining=[...a]
 let matches=0
 for(const key of b){
  const index=remaining.indexOf(key)
  if(index<0)continue
  remaining.splice(index,1)
  matches++
 }
 return matches>=3&&matches/Math.max(a.length,b.length)>=0.75
}
