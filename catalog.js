export const providers=[
 {name:'クラシル',url:'https://www.kurashiru.com/',kind:'公式トップで検索',terms:'https://www.kurashiru.com/service_policy'},
 {name:'みんなのきょうの料理',url:'https://www.kyounoryouri.jp/recipe',kind:'レシピ検索ページ',terms:'https://www.kyounoryouri.jp/contents/links',note:'営利目的のリンクに制限あり。商用化前に確認'},
 {name:'クックパッド',url:'https://cookpad.com/jp/search/',kind:'料理名の検索結果',query:true,terms:'https://cookpad.com/jp/terms'},
 {name:'楽天レシピ',url:'https://recipe.rakuten.co.jp/word/',kind:'料理名の検索結果',query:true,suffix:'/',terms:'https://recipe.rakuten.co.jp/terms/'}
].map(p=>({status:'リンクのみ',note:'再利用許諾なし',...p}))
export function links(name){
 return providers.filter(p=>p.status==='リンクのみ').map(p=>{
  const url=p.url+(p.query?encodeURIComponent(name)+(p.suffix||''):'')
  return `<a class="partner" rel="noopener noreferrer" target="_blank" href="${url}">${p.name}<small>${p.kind} ↗</small></a>`
 }).join('')
}
// 自作の食材モチーフを皿に配置する。外部画像の読み込みは行わない。
const colors=[
 [/トマト|鮭|にんじん/,'#df5133'],[/卵|チーズ|バナナ|かぼちゃ/,'#f6bb37'],
 [/菜|ねぎ|キャベツ|きゅうり|ブロッコリー/,'#6b9943'],[/鶏|油揚げ|納豆/,'#c37b3d'],
 [/豚|ハム/,'#d88b77'],[/豆腐|牛乳|ごはん|ヨーグルト/,'#fffaeb']
]
export function plate(recipe){
 const foods=recipe.parts.map(p=>p.food).filter(f=>!['塩','油','砂糖','しょうゆ','ごま油','酢','みそ','マヨネーズ'].includes(f))
 const seed=recipe.name.charCodeAt(0)
 const pieces=Array.from({length:22},(_,i)=>{
  const f=foods[i%foods.length],color=colors.find(([p])=>p.test(f))?.[1]||'#edcd95'
  const theta=i*2.4+seed,rad=Math.sqrt(i)*13
  const shape=/トマト/.test(f)?'<path d="M-22 0A22 22 0 0 0 22 0Z"/><path fill="#ff9773" d="M-16 3Q-12 22 0 4Q12 22 16 3Z"/>':
  /きゅうり|バナナ|にんじん|じゃがいも/.test(f)?'<circle r="15"/><circle fill="#fff6bf" opacity=".55" r="11"/>':
  /菜|キャベツ|ブロッコリー/.test(f)?'<path d="M-18 10Q-24 -10 -4 -15Q12 -23 20 1Q4 22 -18 10Z"/>':
  '<rect x="-17" y="-13" width="34" height="26" rx="'+(f==='豆腐'?2:10)+'"/><path d="M-9 -7h12" stroke="#fff" stroke-opacity=".42" stroke-width="3"/>'
  return `<g transform="translate(${180+Math.cos(theta)*rad*1.2} ${95+Math.sin(theta)*rad}) rotate(${theta*57})" fill="${color}" stroke="#79451e" stroke-opacity=".14">${shape}</g>`
 }).join('')
 return `<svg class="dish" viewBox="0 0 360 190" aria-label="${recipe.name}のイメージイラスト" role="img">
 <rect width="360" height="190" fill="${['#f4e1bc','#d3e4d7','#f1d6c7'][seed%3]}"/>
 <path d="M0 0h108L36 190H0" fill="#fff" opacity=".46"/><path d="M10 190L82 0M20 190L92 0" stroke="#bd9a72" stroke-width="2"/>
 <ellipse cx="184" cy="104" rx="113" ry="94" fill="#623b21" opacity=".16"/>
 <ellipse cx="180" cy="95" rx="112" ry="94" fill="#fffdf5"/><ellipse cx="180" cy="95" rx="103" ry="86" fill="none" stroke="#54817a" stroke-width="2"/>
 <ellipse cx="180" cy="95" rx="91" ry="75" fill="#eee6d6"/>${pieces}
 <g fill="#326f45" transform="translate(180 93)"><path d="M0 0Q-25 3 -21 -18Q-2 -20 0 0M0 0Q2 -24 21 -14Q17 1 0 0M0 0Q18 0 15 16Q-1 15 0 0"/></g>
 <path d="M311 26l14 144M323 25l11 144" stroke="#765035" stroke-width="5" stroke-linecap="round"/></svg>`
}
