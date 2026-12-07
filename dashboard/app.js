(function(){
const D = window.DATA, M = D.months, N = M.length, F = D.food, A = D.all;
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const pal = () => [1,2,3,4,5,6].map(i => css('--c'+i));
const state = {real:false, cats:new Set(D.cats)};
const charts = {};
const f1 = v => (v === null || v === undefined) ? 'n/a' : v.toFixed(1);
const f2 = v => v.toFixed(2);
const pv = p => p < 0.001 ? '<0.001' : p.toFixed(3);
const src = () => state.real ? D.real : D.idx;
function get(id){ if(!charts[id]) charts[id] = echarts.init(document.getElementById(id)); return charts[id]; }
function base(extra){
  return Object.assign({ color:pal(), textStyle:{color:css('--ink')}, tooltip:{trigger:'axis'},
    grid:{left:55,right:20,top:50,bottom:75}, legend:{top:8,textStyle:{color:css('--ink')}},
    xAxis:{type:'category',data:M,boundaryGap:false,axisLabel:{color:css('--mute')}},
    dataZoom:[{type:'inside'},{type:'slider',height:22,bottom:12}] }, extra);
}
const surge = {silent:true, itemStyle:{opacity:.12}, data:[[{name:'2021-23 price surge', xAxis:'2021-09'},{xAxis:'2023-12'}]]};
const table = (head, rows) => '<table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>';

function kpis(){
  const f = D.q1.find(r => r.name === F);
  const it = [[f1(f.nominal)+'%','Food price rise, '+M[0]+' to '+M[N-1]+' (cash terms)'],
    [f1(f.real)+'%','Food rise after general inflation'],
    [f1(f.peak)+'%','Highest 12-month food rise, '+f.peakMonth],
    ['\u00a3'+D.shop,'Illustrative: a \u00a3100 food shop in Jan 2016, now']];
  document.getElementById('kpis').innerHTML = it.map(k=>'<div class="kpi"><b>'+k[0]+'</b><span>'+k[1]+'</span></div>').join('');
}
function overview(){
  const series = state.real
    ? [{name:'Food relative to general inflation (100 = same as CPI)', data:D.real[F]}, {name:'General inflation baseline', data:M.map(()=>100), lineStyle:{type:'dashed'}}]
    : [{name:'Food & non-alcoholic drink', data:D.idx[F]}, {name:'All-items CPI', data:D.idx[A]}];
  series.forEach((s,i) => { s.type='line'; s.showSymbol=false; if(i===0) s.markArea=surge; });
  get('c-overview').setOption(base({ yAxis:{type:'value',scale:true,name:'Index, Jan 2016 = 100',nameTextStyle:{color:css('--mute')}}, series }), true);
}
function cats(){
  const s = src(), chosen = D.cats.filter(c => state.cats.has(c));
  get('c-cats').setOption(base({
    yAxis:{type:'value',scale:true,name:state.real?'Real index (Jan 2016 = 100)':'Index (Jan 2016 = 100)',nameTextStyle:{color:css('--mute')}},
    series: chosen.map(c => ({name:c,type:'line',showSymbol:false,data:s[c]})) }), true);
  const vals = D.cats.map(c => { const r = D.q1.find(x => x.name === c); return state.real ? r.real : r.nominal; });
  const ch = get('c-catbar');
  ch.setOption({ color:pal(), textStyle:{color:css('--ink')}, grid:{left:55,right:20,top:40,bottom:60},
    title:{text:state.real?'Change since Jan 2016, after general inflation (%)':'Change since Jan 2016, cash terms (%)',textStyle:{fontSize:13,color:css('--ink')}},
    tooltip:{trigger:'axis',valueFormatter:v=>v+'%'},
    xAxis:{type:'category',data:D.cats,axisLabel:{color:css('--mute'),interval:0,rotate:20}}, yAxis:{type:'value',axisLabel:{formatter:'{value}%'}},
    series:[{type:'bar',data:vals.map((v,i)=>({value:v,itemStyle:{opacity:state.cats.has(D.cats[i])?1:.3}}))}] }, true);
  ch.off('click'); ch.on('click', p => toggle(D.cats[p.dataIndex]));
  document.getElementById('q1table').innerHTML = table(['Category','Cash rise %','Rise after inflation %','Peak 12-month change %','Peak month'],
    D.q1.map(r => [r.name, f1(r.nominal), f1(r.real), f1(r.peak), r.peakMonth]));
}
function after(){
  const q = D.q2;
  get('c-yoy').setOption(base({
    yAxis:{type:'value',axisLabel:{formatter:'{value}%'},name:'Change on a year earlier',nameTextStyle:{color:css('--mute')}},
    series:[{name:'Food & non-alcoholic drink',type:'line',showSymbol:false,data:D.yoy[F],
             markLine:{symbol:'none',silent:true,label:{formatter:'Sep 2021',color:css('--mute')},data:[{xAxis:'2021-09'}]}},
            {name:'All-items CPI',type:'line',showSymbol:false,data:D.yoy[A]}] }), true);
  const cm = {textStyle:{color:css('--ink')}};
  get('c-q2bar').setOption({ color:pal(), textStyle:cm.textStyle, grid:{left:55,right:20,top:50,bottom:40},
    title:{text:'Average annual price growth before and after Sep 2021 (%)',textStyle:{fontSize:13,color:css('--ink')}},
    legend:{top:8,right:10,textStyle:{color:css('--ink')}}, tooltip:{trigger:'axis',valueFormatter:v=>v.toFixed(1)+'%'},
    xAxis:{type:'category',data:['Food','All-items CPI'],axisLabel:{color:css('--mute')}}, yAxis:{type:'value',axisLabel:{formatter:'{value}%'}},
    series:[{name:'Before Sep 2021',type:'bar',data:[q.main.annPre,q.allItems.annPre]},{name:'From Sep 2021',type:'bar',data:[q.main.annPost,q.allItems.annPost]}] }, true);
  const row = (n, r) => [n, r.brk, f2(r.pre), f2(r.post), f2(r.diff), f2(r.lo)+' to '+f2(r.hi)];
  document.getElementById('q2table').innerHTML = table(
    ['Series','Break','Mean before (%/month)','Mean after (%/month)','Difference','95% interval'],
    [row('Food (main result)', q.main), row('All-items CPI', q.allItems)].concat(q.sens.map(r => row('Food, other break date', r)))) 
}
function groups(){
  get('c-q3').setOption(base({
    yAxis:{type:'value',scale:true,name:'Real index (Jan 2016 = 100)',nameTextStyle:{color:css('--mute')}},
    series:[{name:'Essentials',type:'line',showSymbol:false,data:D.q3.essReal,markArea:surge},{name:'Other food',type:'line',showSymbol:false,data:D.q3.othReal}] }), true);
  document.getElementById('q3table').innerHTML = table(['Comparison (essentials minus other)','Gap (%/month)','95% interval','Gap (points/year)'],
    D.q3.rows.map(r => [r.label, f2(r.mean), f2(r.lo)+' to '+f2(r.hi), f2(r.perYear)])) +
    '<p class="note">If the interval includes 0, the data do not clearly show a difference.</p>';
}
function toggle(c){
  state.cats.has(c) ? state.cats.delete(c) : state.cats.add(c);
  document.querySelectorAll('#catPicker input').forEach(i => i.checked = state.cats.has(i.value));
  cats();
}
document.getElementById('catPicker').innerHTML = D.cats.map(c => '<label><input type="checkbox" value="'+c+'" checked> '+c+'</label>').join('');
document.getElementById('catPicker').addEventListener('change', e => toggle(e.target.value));

const R = {overview:overview, categories:cats, after:after, groups:groups}, done = {};
function show(tab){
  document.querySelectorAll('.panel').forEach(p => p.hidden = p.id !== tab);
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
  if(R[tab]){ if(!done[tab]){ R[tab](); done[tab] = true; } Object.values(charts).forEach(c => c.resize()); }
  history.replaceState(null,'','#'+tab);
}
const rerender = () => Object.keys(done).forEach(t => R[t]());
kpis();
document.getElementById('tabs').addEventListener('click', e => { if(e.target.dataset.tab) show(e.target.dataset.tab); });
document.getElementById('realToggle').addEventListener('change', e => { state.real = e.target.checked; rerender(); });
window.addEventListener('resize', () => Object.values(charts).forEach(c => c.resize()));
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', rerender);
const h = location.hash.slice(1);
show(['overview','categories','after','groups','legal','methods'].includes(h) ? h : 'overview');
})();
