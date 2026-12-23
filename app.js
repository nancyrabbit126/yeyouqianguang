const $=id=>document.getElementById(id),last=pages.length-1,cacheKey='wildlight-v1'
document.querySelectorAll('[data-icon]').forEach(b=>{
 b.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24"><use href="#'+b.dataset.icon+'"/></svg>')
 if(b.ariaLabel)b.title=b.ariaLabel
})
let pos=0,scale=0,resumed=false,idx=0,fromMenu=false
function recall(){try{let v=JSON.parse(localStorage.getItem(cacheKey));if(v&&pages[v.pos]){pos=v.pos;scale=v.scale||0;resumed=true}}catch{}}
function save(){try{localStorage.setItem(cacheKey,JSON.stringify({pos,scale}))}catch{}}
function size(){document.body.style.setProperty('--size',['',matchMedia('(max-width:650px)').matches?'21px':'26px','16px'][scale])}
function font(){scale=(scale+1)%3;size();save()}
function back(){
 $('home').hidden=false;$('reader').hidden=true
 if(resumed){$('label').textContent='继续阅读';$('resume').hidden=false;$('resume').textContent=chapters[pages[pos][2]][1]+' · 第 '+(pos+1)+' 页'}
}
function full(){if(document.fullscreenElement)document.exitFullscreen();else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{});else readAt(pos)}
if(!document.documentElement.requestFullscreen)$('home').querySelector('button').hidden=true
const data=new Map(),jobs=new Map(),slow=navigator.connection?.saveData
function register(batch){
 for(const [key,value] of Object.entries(batch)){
 const binary=atob(value),bytes=new Uint8Array(binary.length)
 for(let j=0;j<binary.length;j++)bytes[j]=binary.charCodeAt(j)
 data.set(key,URL.createObjectURL(new Blob([bytes],{type:'image/webp'})))
 }
}
function load(i,small=false){
 const id=small?'s'+i:String(i),group=(small?mini:assets)[i]
 if(data.has(id))return Promise.resolve(data.get(id))
 if(!jobs.has(group))jobs.set(group,new Promise((ok,bad)=>{
 let script=document.createElement('script')
 script.src=group+'.js';script.onload=()=>{script.remove();ok()}
 script.onerror=()=>{script.remove();jobs.delete(group);bad()}
 document.head.append(script)
 }))
 return jobs.get(group).then(()=>data.get(id))
}
const warm=new Map()
async function prepare(i){
 let url=await load(i)
 if(!warm.has(i)){
 const img=new Image();img.src=url
 warm.set(i,img)
 if(warm.size>7)warm.delete(warm.keys().next().value)
 }
 let img=warm.get(i)
 if(img.decode)await img.decode().catch(()=>{})
 return url
}
async function show(el,i){
 if(el.dataset.art===String(i))return
 el.dataset.art=i
 for(let attempt=0;attempt<3;attempt++){
 try{
 const url=await prepare(i)
 if(el.dataset.art!==String(i))return
 el.src=url
 if(el.id==='art')$('haze').style.backgroundImage='url('+url+')'
 return
 }catch{await new Promise(r=>setTimeout(r,500*(attempt+1)))}
 }
 if(el.dataset.art===String(i)){delete el.dataset.art;el.removeAttribute('src');el.alt='插画加载失败，请检查网络后重新翻页'}
}
let timer
function paint(n,i){
 show($('art'),i)
 clearTimeout(timer)
 timer=setTimeout(()=>{
 const more=new Set([i])
 for(let j=n+1;j<=last&&more.size<(slow?2:4);j++)more.add(pages[j][1])
 more.delete(i);for(let id of more)prepare(id).catch(()=>{})
 },180)
}
const watch='IntersectionObserver' in window?new IntersectionObserver(entries=>{
 for(let e of entries)if(e.isIntersecting){thumbnail(e.target);watch.unobserve(e.target)}
},{root:$('modal'),rootMargin:'400px'}):null
function thumbnail(img){load(+img.dataset.thumb,true).then(url=>img.src=url).catch(()=>show(img,+img.dataset.thumb))}

const illustrations=[],seen=new Set()
pages.forEach(([s,i,c],p)=>{if((i<170||i>199)&&!seen.has(i)){illustrations.push({i,c,p});seen.add(i)}})
function readAt(n){
 if(n>last){back();return}
 if(!pages[n])return
 pos=n;resumed=true;save()
 $('modal').close();$('home').hidden=true;$('reader').hidden=false
 let [s,i,c]=pages[n],ch=chapters[c]
 $('chapter').textContent=ch[1]+' · '+ch[2]
 $('para').textContent=s;$('para').scrollTop=0
 $('prev').disabled=!n;$('next').textContent=n===last?'全书完':'下一页'
 $('num').textContent=(n+1)+' / '+pages.length;$('seek').value=n
 paint(n,i)
}
function move(d){readAt(pos+d)}
function menu(gallery=false){
 watch?.disconnect();$('heading').textContent=gallery?'CG 画廊 · '+illustrations.length:'章节目录'
 $('items').innerHTML=chapters.map(([start,number,title],c)=>{
 if(!gallery)return '<button class="ch" onclick="readAt('+start+')"><span>'+number+'</span>'+title+'<em>'+(pages[pos][2]===c&&resumed?'在读':start+1)+'</em></button>'
 return '<h3>'+number+' · '+title+'</h3><div class="grid">'+illustrations.map(({i,c:chapter},k)=>chapter===c?'<button onclick="view('+k+')"><img loading="lazy" alt="'+title+' 插画 '+(k+1)+'" data-thumb="'+i+'"></button>':'').join('')+'</div>'
 }).join('')
 $('modal').showModal();$('modal').scrollTop=0;document.querySelectorAll('[data-thumb]').forEach(img=>watch?watch.observe(img):thumbnail(img))
}
function view(k){
 fromMenu=k!==undefined
 if(fromMenu){idx=k;$('modal').close();rotate(0)}else show($('big'),pages[pos][1])
 $('znav').hidden=!fromMenu;$('zoom').hidden=false
}
function unzoom(){$('zoom').hidden=true;if(fromMenu)$('modal').showModal()}
function rotate(d){idx=(idx+d+illustrations.length)%illustrations.length;show($('big'),illustrations[idx].i);$('jump').textContent='阅读此处 · '+(idx+1)+' / '+illustrations.length}
function goScene(){$('zoom').hidden=true;readAt(illustrations[idx].p)}
let sx,sy,swiped=0
$('reader').addEventListener('touchstart',e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true})
$('reader').addEventListener('touchend',e=>{
 if(e.target.closest('button,input')||e.touches.length)return
 let dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy
 if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5){swiped=Date.now();move(dx<0?1:-1)}
},{passive:true})
$('reader').onclick=e=>{if(!e.target.closest('button,input,.bar,header')&&Date.now()-swiped>400&&!window.getSelection().toString())move(e.clientX<innerWidth*.22?-1:1)}
document.addEventListener('keydown',e=>{
 if($('modal').open)return
 let d=({ArrowLeft:-1,ArrowRight:1,' ':1,PageDown:1,PageUp:-1})[e.key]
 if(!$('zoom').hidden){if(e.key==='Escape')unzoom();else if(d&&fromMenu)rotate(d);return}
 if($('reader').hidden)return
 if(e.key==='Escape')back()
 if(d){e.preventDefault();move(d)}
})
$('seek').max=last;recall();size();back()

if(!slow)window.addEventListener('load',()=>prepare(pages[pos][1]).catch(()=>{}))