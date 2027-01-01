'use strict';
const $=id=>document.getElementById(id),fmt=(v,n=2)=>v.toFixed(n),num=n=>n.toLocaleString('en-US'),sg=(x,n=2)=>(x>0?'+':'')+fmt(x,n).replace('-','−'),names=['物体拖动','物体下落','布料下落','夹爪拖布','SIM1 双臂','SkillWeaver'];
const picks=[
 ['P42_v7_o1_R10',55,'夹爪拖布','布边与障碍物','红点表示布边与障碍物的交点。整段位置误差下降，累计穿边从 43,854 增至 55,107 条次。'],
 ['T02_v9_o0_R09',140,'物体拖动','跟随控制','观察抓取点与目标的距离，再比较物体最后的朝向。'],
 ['B23_v0_o0_S03',270,'弹性方块','回弹失败','真值方块已与刚体分离，两个模型仍黏在附近。第 270 帧，Unified Topo 有 59 条弹性体表面边穿过刚体，内部粒子计数却为零。'],
 ['T056_V01_C10',414,'双臂折叠','形状偏差','对照布料宽度、折线和抓取区域。即使中心更接近真值，折叠的形状仍可能出错。'],
 ['B39_v9_o0_R05',209,'枕头碰撞','分物体看','整段刚体误差从 211.01 降至 44.40 mm，枕头自身的误差从 13.13 升至 24.15 mm。'],
 ['D32_v5_o0_R08',219,'布料下落','接触与位置','累计穿边从 34,762 降到 5,654 条次，但位置误差变大。两项指标需要分开看。'],
 ['s1842_R03',134,'关节物体','运动偏差','观察机械臂动作与物体朝向。这个场景中，Unified Topo 的位置误差接近 V3 的两倍。']];
const ids=new Map(report.rev.map(x=>[x[0].replaceAll('/','_'),x]));
let ptr=0;
$('picks').innerHTML=picks.map((x,i)=>'<button data-i="'+i+'" aria-pressed="false">'+x[2]+'</button>').join('');
function pick(id,f,scroll=true){
 if(!ids.has(id))return;
 $('film').contentWindow.postMessage({tf:'pick',id,f},location.origin);
 if(scroll)$('viewer').scrollIntoView();
}
function sync(id,f){
 const r=ids.get(id);if(!r)return;
 ptr=id+'-'+f;
 $('detail').href='../unified-grip80/index.html#'+ptr;
 const i=picks.findIndex(x=>x[0]===id);
 [...$('picks').children].forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
 $('caption').innerHTML='<b>'+(i<0?r[0]:picks[i][3])+'</b>'+'整段 L2　<span class="v3">'+fmt(r[2])+'</span> → <span class="ut">'+fmt(r[3])+'</span> mm。'+(i<0?'':picks[i][4]);
}
$('picks').onclick=e=>{if(e.target.tagName==='BUTTON'){const r=picks[+e.target.dataset.i];pick(r[0],r[1],false)}};
addEventListener('message',e=>{
 if(e.source!==$('film').contentWindow||e.origin!==location.origin)return;
 const d=e.data;if(d.tf==='point')sync(d.key,d.f);
 if(d.tf==='size'&&d.h>80&&d.h<2000)$('film').height=d.h+2;
});
let req=location.hash.slice(1).split('-');if(!ids.has(req[0]))req=picks[0];else document.addEventListener("DOMContentLoaded",()=>$("viewer").scrollIntoView());sync(req[0],+req[1]||0);
$('film').src='frame.html#'+req[0]+'-'+(+req[1]||0);
addEventListener('hashchange',()=>{const [id,f]=location.hash.slice(1).split('-');if(ids.has(id))pick(id,+f||0)});
$('copy').onclick=async()=>{
 const frame=$('film').contentWindow;
 if(frame.document.getElementById('play')?.textContent.includes('暂停'))frame.document.getElementById('play').click();
 await new Promise(res=>setTimeout(res,50));
 let url=location.href.split('#')[0]+'#'+ptr;
 try{await navigator.clipboard.writeText(url);$('copy').textContent='链接已复制';setTimeout(()=>$('copy').textContent='复制当前帧链接',1450)}catch{prompt('复制当前帧链接',url)}
};
new IntersectionObserver(es=>{if(!es[0].isIntersecting)$('film').contentWindow.postMessage({tf:'halt'},location.origin)}).observe($('film'));
function tabs(el,attr,initial,act){
 function run(v){[...$(el).children].forEach(t=>t.setAttribute('aria-pressed',t.dataset[attr]===v));act(v)}
 $(el).onclick=e=>{if(e.target.tagName==='BUTTON')run(e.target.dataset[attr])};run(initial);
}
tabs('weights','w','macro',w=>{
 const arr=report[w==='balance'?'balance':'all'],q=arr.slice(0,6),avg=i=>w==='macro'?q.reduce((n,r)=>n+r[i],0)/6:arr[6][i],v=avg(1),u=avg(2);
 $('mm').innerHTML='<span class="v3">'+fmt(v)+'</span> <i>→</i> <span class="ut">'+fmt(u)+'</span>';
 $('rel').textContent=sg((u/v-1)*100)+'%';
 $('wins').innerHTML=num(arr[6][3])+' <small>/ '+num(arr[6][0])+'</small>';
 $('weighttext').textContent=({macro:'六种任务各占 1/6，先算类内均值。下方列出完整开发集的每类样本数和胜数。',micro:'每条轨迹一票。SkillWeaver 占 49.9%，该类误差上升，因此总体优势缩小。',balance:'从同一开发集取每类 100 条，保留相同权重和推理协议。该子集与完整评测有重叠。'})[w];
 $('rows').innerHTML=q.map((r,i)=>'<div class="taskrow"><div><b>'+names[i]+'</b><small>'+num(r[0])+' 条轨迹</small></div><div class="tracks">'+[1,2].map(j=>'<div class="track '+(j===1?'v3':'ut')+'"><i style="width:calc((100% - 52px)*'+r[j]/105+')"></i><em>'+fmt(r[j])+'</em></div>').join('')+'</div><div class="ratio '+(r[5]<0?'ut':'bad')+'">'+sg(r[5])+'%</div><div class="win">'+num(r[3])+' / '+num(r[0])+'<small>Unified Topo 胜</small></div></div>').join('');
});
const cases={
 cloth:['770 <small>/ 1,304 条</small>','轨迹更准，布面却更容易自交','在全场 L2 改善的布料轨迹中，59.0% 的自交比例上升。SIM1 的末段布料误差从 91.14 升至 99.64 mm，自交边比例从 13.52% 升至 19.00%。','末段取最后三分之一。几何统计每条等距抽取 13 帧。自交检查布边与非相邻三角面，穿外物只计真值无穿边的帧。两者均不代表穿入深度。',0],
 elastic:['22 <small>/ 785 个对象</small>','弹得更高，形变仍难恢复','760 条含弹性体的轨迹中，705 条有完整的冲击后时间窗。按 785 个对象等权，平均回弹达到真值的 48.2%，但仅 2.8% 达到半恢复。','半恢复要求峰值后连续 3 帧压缩量不超过各自峰值一半。高度和向上动能取真值峰值压缩后 150 ms，质心上升不保证物体离地。底部两项按全部 760 条轨迹平均。',2],
 time:['+8.0%','推理变慢，长程收益因任务而异','净训练时间增加 50.3%。末 16 帧的全场误差均值下降，SIM1 仍有明显的折叠偏差。两组都用了相同的 XPBD。','A800 单卡交替推理，含预热、缓存、投影前坐标保存和 XPBD，排除读盘及 CPU 评分。净训练来自两个卡位，排除评测与存盘。投影前数据也使用已投影的历史。',3]};
tabs('phys','t','cloth',kind=>{
 let a=cases[kind],r=report.bounce,phys=report.phy,both=kind==='elastic';
 $('explain').innerHTML='<div class="big">'+a[0]+'</div><h3>'+a[1]+'</h3><p>'+a[2]+'</p><button>查看'+picks[a[4]][2]+'回放 ↑</button>';
 $('explain').querySelector('button').onclick=()=>pick(...picks[a[4]].slice(0,2));
 const row=(label,key)=>[label,...phys[key].slice(1),num(phys[key][0])+' 条'];
 let rows=kind==='cloth'?[row('末段位置 / mm','post_late_l2_mm'),row('末段中心 / mm','post_late_center_mm'),row('去中心形状 / mm','post_late_shape_mm'),row('边长误差 / mm','post_late_edge_mm'),row('贴合召回 ↑ / %','post_recall_pct'),row('自交边 · 投影前 / %','pre_self_pct'),row('自交边 · 投影后 / %','post_self_pct'),row('穿外物 · 投影前 / 条','pre_clean_outer'),row('穿外物 · 投影后 / 条','post_clean_outer')]:both?[['回弹高度 / mm',r.v3.pred_bounce_mm,r.unified_topo.pred_bounce_mm,r.v3.gt_bounce_mm],['向上动能峰值 / (mJ/kg)',r.v3.pred_up,r.unified_topo.pred_up,r.v3.gt_up],['达到半恢复 / 个',r.v3.recovered,r.unified_topo.recovered,785],['最大压缩误差 / 百分点',...phys.post_peak_error_pp.slice(1),0],['残余压缩误差 / 百分点',...phys.post_tail_pp.slice(1),0]]:[row('前 16 帧 / mm','first16'),row('末 16 帧 / mm','last16'),row('投影前 L2 / mm','pre_mm'),['投影后 L2 / mm',...report.all[6].slice(1,3),'7,779 条'],['净训练 / h',18.04,27.12,'80k 步'],['每帧推理 / ms',8.14,8.80,'全量'],['推理 FPS ↑',122.82,113.69,'全量']];
 $('physplot').innerHTML='<table><thead><tr><th>指标</th><th class="v3">V3</th><th class="ut">Unified Topo</th><th>'+(both?'GT':'范围')+'</th></tr></thead><tbody>'+rows.map(t=>'<tr><td>'+t[0]+'</td>'+[1,2,3].map(j=>'<td class="pcell '+['','v3','ut',''][j]+'">'+(typeof t[j]==='number'?fmt(t[j],Number.isInteger(t[j])?0:2):t[j])+(j!==3?'<i style="width:'+76*t[j]/Math.max(t[1],t[2],both?t[3]:0)+'%"></i>':'')+'</td>').join('')+'</tr>').join('')+'</tbody></table><div class="small">'+a[3]+'</div>';
});

let data=[],set=[],page=0,sel=null,coords=[],size=8,loaded=false;
names.forEach((n,i)=>$('task').add(new Option(n,i)));
const dif=r=>r[3]-r[2],tone=r=>dif(r)<0?'ut':'bad',duo=(r,i)=>'<b class="v3">'+fmt(r[i])+'</b> → <b class="ut">'+fmt(r[i+1])+'</b>';
function filter(){
 let q=$('search').value.trim().replace('/','_').toLowerCase(),k=+$('task').value,f=$('result').value,o=$('sort').value;
 set=data.filter(r=>(k===-1||r[1]===k)&&r[0].toLowerCase().replace('/','_').includes(q)&&({all:true,win:dif(r)<0,loss:dif(r)>0,trade:dif(r)<0&&r[12]!=null&&r[12]<r[13],balance:r[7],watch:r[6]})[f]);
 set.sort(({name:(a,b)=>a[0].localeCompare(b[0]),gap:(a,b)=>Math.abs(dif(b))-Math.abs(dif(a)),worst:(a,b)=>dif(b)-dif(a),best:(a,b)=>dif(a)-dif(b)})[o]);
 $('count').textContent=num(set.length)+' 条 · Unified Topo 胜 '+num(set.filter(r=>dif(r)<0).length);
 select(0)
}
function select(i){
 page=Math.floor(i/size);sel=set[i];let r=sel;
 $('pages').textContent=(r?page+1:0)+' / '+Math.ceil(set.length/size);
 $('prev').disabled=page===0;$('next').disabled=(page+1)*size>=set.length;
 $('table').innerHTML=set.slice(page*size,(page+1)*size).map((x,j)=>'<tr tabindex="0" data-i="'+(j+page*size)+'" class="'+(x===r?'hot':'')+'"><td>'+x[0]+'<small>'+names[x[1]]+(x[6]?' · ▶':'')+'</small></td><td>'+fmt(x[2])+'</td><td>'+fmt(x[3])+'</td><td class="'+tone(x)+'">'+sg(dif(x))+'</td></tr>').join('')||'<tr><td colspan="4">没有符合条件的轨迹</td></tr>';
 draw();
 if(!r){$('inspect').textContent='请调整筛选条件或清空搜索。';return}
 $('inspect').innerHTML='<div class="inspectrow"><b>'+r[0]+'</b><span>'+names[r[1]]+' · '+r[4]+' 个预测帧 · '+r[5]+' Hz</span><span>全程 L2　'+duo(r,2)+' mm</span>'+(r[6]?'<button>同步回放 ↑</button>':'')+'</div><div class="inspectrow">'+[[8,'前 16 帧','mm'],[10,'末 16 帧','mm'],[16,'投影前','mm'],[12,'自交边','%'],[14,'回弹高度误差','mm']].filter(x=>r[x[0]]!=null).map(([k,n,u])=>'<span>'+n+'　'+duo(r,k)+' '+u+'</span>').join('')+'</div>';
 if(r[6])$('inspect').querySelector('button').onclick=()=>{let id=r[0].replace('/','_');pick(id,ids.get(id)[4])};
}
function draw(){
 const cv=$('plot'),w=cv.clientWidth,h=cv.clientHeight,d=Math.min(2,window.devicePixelRatio||1),c=cv.getContext('2d');
 cv.width=w*d;cv.height=h*d;c.scale(d,d);coords=[];
 const l=51,b=h-42,rt=w-15,T=18;
 const limit=Math.max(100,...set.map(x=>Math.max(x[2],x[3]))),max=limit*1.14,pos=v=>Math.log10(1+v)/Math.log10(1+max),X=v=>l+pos(v)*(rt-l),Y=v=>b-pos(v)*(b-T);
 function line(x,y,j,k,color){c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(j,k);c.stroke()}
 c.font='12px Segoe UI, sans-serif';c.fillStyle='#536970';
 for(let x of [0,1,3,10,30,100,300,1000,3000,10000]){if(x>max)break;line(X(x),T,X(x),b,'#dee7e7');line(l,Y(x),rt,Y(x),'#dee7e7');c.textAlign='center';c.fillText(x,X(x),b+16);c.textAlign='right';c.fillText(x,l-6,Y(x)+4)}
 line(l,b,rt,T,'#547074');c.textAlign='center';c.fillStyle='#2457a3';c.fillText('V3 / mm',(l+rt)/2,h-6);c.save();c.translate(11,(T+b)/2);c.rotate(-Math.PI/2);c.fillStyle='#007366';c.fillText('Unified Topo / mm',0,0);c.restore();
 for(const r of set){let x=X(r[2]),y=Y(r[3]);coords.push([x,y]);c.fillStyle=dif(r)<0?'#008373':'#3463c3';c.globalAlpha=set.length>1000?.26:.65;c.beginPath();c.arc(x,y,set.length>1500?1.8:2.9,0,7);c.fill()}
 c.globalAlpha=1;if(sel){let x=X(sel[2]),y=Y(sel[3]);c.lineWidth=2.3;c.strokeStyle='#182d35';c.beginPath();c.arc(x,y,6,0,7);c.stroke()}
}
function nearest(e){let best=170,i=-1;coords.forEach(([x,y],j)=>{let d=(x-e.offsetX)**2+(y-e.offsetY)**2;if(d<best){best=d;i=j}});return i}
$('plot').onclick=e=>{const i=nearest(e);if(i>=0)select(i)};
$('plot').onpointermove=e=>{const r=set[nearest(e)];$('tip').hidden=!r;if(r)$('tip').textContent=r[0]+'　'+fmt(r[2])+' → '+fmt(r[3])+' mm'};
$('plot').onpointerleave=()=>$('tip').hidden=true;
$('table').onclick=e=>{let tr=e.target.closest('tr[data-i]');if(tr)select(+tr.dataset.i)};
$('table').onkeydown=e=>{if(e.key==='Enter')e.target.click()};
$('prev').onclick=()=>select((page-1)*size);$('next').onclick=()=>select((page+1)*size);
for(const k of ['task','result','sort','search'])$(k).oninput=filter;
$('clear').onclick=()=>{for(const k of ['task','result','sort'])$(k).selectedIndex=0;$('search').value='';filter()};
addEventListener('resize',()=>{if(loaded)draw()});
async function load(){
 if(loaded)return;loaded=true;
 try{const r=await fetch('points.json');if(!r.ok)throw Error(r.status);data=await r.json();if(data.length!==7779)throw Error('incomplete');filter()}
 catch(e){loaded=false;$('count').innerHTML='<button id="retry">加载失败，点击重试</button>';$('retry').onclick=load}
}
new IntersectionObserver(es=>{if(es[0].isIntersecting)load()},{rootMargin:'800px'}).observe($('explore'));

