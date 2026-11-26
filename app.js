'use strict';
const db = window.CAMPUS;
const by = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = new Intl.NumberFormat('en-IN');
const num = x => fmt.format(x);
const pct = (a,b) => b ? (100*a/b).toFixed(1)+'%' : '—';
const money = a => '₹'+(a>=1e7 ? (a/1e7).toFixed(2)+' Cr' : (a/1e5).toFixed(1)+' L');
const sum = (rows,key) => rows.reduce((n,r)=>n+(r[key]||0),0);
const tally = (rows,key) => rows.reduce((a,r)=>(a[r[key]]=(a[r[key]]||0)+1,a),Object.create(null));
const lookup = Object.fromEntries(db.units.map(u=>[u.id,u]));
const years = [...new Set(db.admissions.map(r=>r.year))];
const state = {year:'All', school:'All',route:'All', group:'All', cutoff:'Full year', reason:'All', outcome:'All',query:'',scenario:75};
const pages = {
 overview:['Command Center','Executive intelligence','Monitor performance, investigate exceptions, and assign the next action.','▥'],
 journey:['Student Journey 360','Admission to career outcomes','Follow enrolment, readiness, and graduate outcomes across cohorts.','◎'],
 history:['Student Records','Registrar records review','Compare earlier academic records with each student’s latest position.','▤'],
 placements:['Placement Diagnostics','Career intelligence','See who joined, who is seeking a role, and where candidates dropped out.','↗'],
 directory:['University Directory','Campus coverage','Open a scorecard for any academic department or operating office.','▦'],
 actions:['Action Register','Execution and review','Assign owners and measure the result of each intervention.','✓'],
 presentation:['Registrar Briefing','Leadership demonstration','Review the decisions, follow the evidence, and see how interventions are tracked.','◫'],
 simulator:['What-If Simulator','Planning','Estimate additional interviews and offers from improved assessment conversion.','◈']
};
let actions = [];
try { actions = JSON.parse(localStorage.getItem('campusledger-actions-v1') || '[]'); if(!Array.isArray(actions)) actions=[]; } catch {}
let evidence = new Map();
const htmlSelect = (key,label,values) => '<label>'+esc(label)+'<select data-filter="'+key+'">'+values.map(x=>'<option'+(String(x)===String(state[key])?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>';
const metric = (label,value,sub) => '<div class="metric"><b>'+esc(label)+'</b><strong>'+esc(value)+'</strong><b>'+esc(sub)+'</b></div>';
const metrics = items => '<div class="metrics">'+items.map(x=>metric(...x)).join('')+'</div>';
const panel = (title,sub,body) => '<section class="panel"><h2>'+esc(title)+'</h2>'+(sub?'<p>'+esc(sub)+'</p>':'')+body+'</section>';
const grid = (a,b) => '<div class="grid">'+a+b+'</div>';
const btn = (label,attrs) => '<button '+attrs+'>'+esc(label)+'</button>';
const table = (headers,rows) => rows.length ? '<div class="table"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>' : '<p>No records match the selected filters.</p>';
function chart(items,max=Math.max(1,...items.map(x=>x[1]))) {
 return items.length?'<div class="chart">'+items.map(([label,value,display])=>'<div class="bar"><span>'+esc(label)+'</span><div class="track"><span style="width:'+Math.max(0,Math.min(100,value/max*100))+'%"></span></div><strong>'+esc(display??num(value))+'</strong></div>').join('')+'</div>':'<p>No matching records.</p>';
}
function dataFor(unit){
 const academic = r => (state.year==='All'||r.year===state.year) && (!unit||unit===r.unit) && (unit||state.school==='All'||lookup[r.unit].group===state.school||lookup[r.unit].kind==='Office');
 const months=[4,5,6,7,8,9,10,11,12,1,2,3];
 const allowed = r => academic(r) && (state.cutoff==='Full year'|| months.indexOf(r.month)<=months.indexOf(Number(state.cutoff.split(' ')[0])));
 return {students:db.students.filter(r=>academic(r)&&(state.route==='All'||r.route===state.route)),admissions:db.admissions.filter(academic),fin:db.finance.filter(allowed),ops:db.operations.filter(allowed)};
}
function signal(id,title,description,owner,next,baseline,target,rows=[],severity='Review',direction='at least'){
 const scopedId=[id,state.year,state.school,state.route,state.cutoff].join('|');
 const item={id:scopedId,title,description,owner,next,baseline,target,direction,severity,rows};
 evidence.set(scopedId,item);
 return item;
}
function signals(d, scope='campus'){
 const list=[];
 const total=sum(d.admissions,'seats'), enrolled=sum(d.admissions,'enrolled');
 if(total && enrolled/total<.9) list.push(signal(scope+'-admission','Seats remain available',num(total-enrolled)+' of '+num(total)+' seats are unfilled. Seat fill is '+pct(enrolled,total)+'.','Admissions Lead','Review application-to-offer conversion by department and contact applicants with pending offers.',+(100*enrolled/total).toFixed(1),90));
 const base=d.students.filter(r=>r.graduate&&r.seeking);
 const backlog=base.filter(r=>r.backlogs>0);
 if(backlog.length) list.push(signal(scope+'-backlogs','Backlogs and placement eligibility',num(backlog.length)+' of '+num(base.length)+' graduating job seekers have an active backlog. Demo placement rules require no backlogs.','Dean + Placement Lead','Schedule backlog clearance support and review eligibility after the next result update.',+(100*backlog.length/base.length).toFixed(1),5,backlog,'High priority','at most'));
 const shortlisted=base.filter(r=>r.shortlisted);
 const failed=shortlisted.filter(r=>!r.assessment);
 if(failed.length) list.push(signal(scope+'-assessment','Assessment conversion gap',num(failed.length)+' of '+num(shortlisted.length)+' shortlisted job seekers have not cleared the assessment cutoff.','Placement Training Lead','Run targeted assessment practice and measure the next drive’s clearance rate.',+(100*(shortlisted.length-failed.length)/shortlisted.length).toFixed(1),80,failed));
 const due=sum(d.fin,'due'),collected=sum(d.fin,'collected');
 if(due&&collected/due<.9) list.push(signal(scope+'-fee','Fee collection below target',money(due-collected)+' remains outstanding in the selected financial period.','Finance Lead','Review unpaid balances and scholarship or instalment approvals before allocating follow-up.',+(100*collected/due).toFixed(1),90));
 return list;
}
function alertCards(items){
 return items.length?items.map(x=>'<article class="alert"><span class="tag">'+esc(x.severity)+'</span> <b>'+esc(x.title)+'</b><p>'+esc(x.description)+'</p><p><strong>Next action</strong> · '+esc(x.next)+'</p>'+btn('View evidence','data-evidence="'+esc(x.id)+'"')+' '+btn(actions.some(a=>a.id===x.id)?'Open action':'Add action','data-add="'+esc(x.id)+'"')+'</article>').join(''):'<p>No threshold exceptions in this selection.</p>';
}
function overview(d){
 const graduate=d.students.filter(r=>r.graduate),seek=graduate.filter(r=>r.seeking);
 return metrics([['Enrolments',num(sum(d.admissions,'enrolled')),'Selected admission cohorts'],['Eligible job seekers',num(seek.filter(r=>r.eligible).length),'Graduating demo students'],['Verified joining',pct(sum(seek,'joined'),seek.length),num(sum(seek,'joined'))+' of '+num(seek.length)+' graduating seekers'],['Fee realization',pct(sum(d.fin,'collected'),sum(d.fin,'due')),money(sum(d.fin,'collected'))+' collected']])+
 grid(panel('School performance','Seat fill by academic school',chart([...new Set(db.units.filter(u=>u.kind==='Academic').map(u=>u.group))].map(g=>{const r=d.admissions.filter(x=>lookup[x.unit].group===g);const s=sum(r,'seats');return [g,s?100*sum(r,'enrolled')/s:0,pct(sum(r,'enrolled'),s)];}),100))+
 '<div class="panel stack"><h2>Campus operating performance</h2><p>Weighted office completion across the selected financial periods.</p>'+opsChart(d.ops)+'</div>',
 panel('Intelligence & next actions','Priorities based on the current filters.',alertCards(signals(d)))) + registrarLinks();
}
function opsChart(rows){
 const groups=[...new Set(rows.map(r=>lookup[r.unit].group))];
 return chart(groups.map(g=>{const a=rows.filter(r=>lookup[r.unit].group===g);return [g,100*sum(a,'completed')/sum(a,'total'),pct(sum(a,'completed'),sum(a,'total'))];}),100);
}
function admissionChart(rows){
 return chart([['Enquiries',sum(rows,'enquiries')],['Applications',sum(rows,'applications')],['Admission offers',sum(rows,'offers')],['Enrolled',sum(rows,'enrolled')]]);
}
const stages=[['seeking','Job seekers'],['eligible','Eligible'],['applied','Applied'],['shortlisted','Shortlisted'],['assessment','Cleared assessment'],['interviewed','Interviewed'],['offered','Offer received'],['accepted','Accepted'],['joined','Joined']];
function placementChart(rows){return chart(stages.map(([k,label])=>[label,sum(rows,k)]));}
function outcomeChart(rows){return chart(Object.entries(tally(rows,'outcome')).sort((a,b)=>b[1]-a[1]));}
function studentsTable(rows){
 const headers=['Student ID','Department','Cohort','Admission route','Attendance','Backlogs','Readiness','Outcome','Recorded reason',''];
 return table(headers,rows.slice(0,75).map(r=>[r.id,lookup[r.unit].name,r.year,r.route,r.attendance+'%',r.backlogs,r.readiness,r.outcome,r.reason||'—'].map(esc).concat(btn('Open journey','data-student="'+esc(r.id)+'"'))));
}
function journey(d){
 const graduate=d.students.filter(r=>r.graduate);
 return metrics([['Student profiles',num(d.students.length),'Distinct synthetic IDs'],['Graduating students',num(graduate.length),'Eligible for outcome reporting'],['Internship exposure',pct(sum(graduate,'internship'),graduate.length),'Share of graduating students'],['Active backlogs',num(d.students.filter(r=>r.backlogs>0).length),'Students with one or more']])+
 grid(panel('Admission funnel','Admission totals by cohort and school. Student route applies only to individual records.',admissionChart(d.admissions)),panel('Graduate outcomes','One recorded outcome per graduating student.',outcomeChart(graduate)))+
 panel('Student journey records',num(d.students.length)+' matches. The first 75 are shown.',studentsTable(d.students));
}
function placements(d){
 const grad=d.students.filter(r=>r.graduate), seekers=grad.filter(r=>r.seeking);
 const filtered=grad.filter(r=>(state.reason==='All'||r.reason===state.reason)&&(state.outcome==='All'||r.outcome===state.outcome));
 const routes=Object.entries(grad.reduce((groups,r)=>{(groups[r.route]??=[]).push(r);return groups;},Object.create(null)));
 return metrics([['Graduating job seekers',num(seekers.length),'Denominator for joining rate'],['Offers received',num(sum(seekers,'offered')),'Distinct students'],['Joining verified',num(sum(seekers,'joined')),pct(sum(seekers,'joined'),seekers.length)+' of job seekers'],['Still seeking',num(seekers.filter(r=>r.outcome.includes('seeking')).length),'Eligible and ineligible']])+
 grid(panel('Recruitment funnel','Distinct graduating job seekers by milestone.',placementChart(seekers)),panel('Recorded placement barriers','Reasons in the synthetic source records. Unconfirmed reasons are shown separately.',chart(Object.entries(tally(seekers.filter(r=>r.reason),'reason')).sort((a,b)=>b[1]-a[1]))))+
 grid(panel('Outcomes by admission route','Joining rate uses graduating job seekers in the same route.',table(['Route','Graduates','Seeking','Joined','Joining rate'],routes.map(([k,r])=>[k,num(r.length),num(sum(r,'seeking')),num(sum(r,'joined')),pct(sum(r,'joined'),sum(r,'seeking'))].map(esc)))),
 panel('Placement intelligence','Review evidence before assigning an action.',alertCards(signals({...d,admissions:[],fin:[]}))))+
 panel('Who joined and who is still seeking',num(filtered.length)+' matches. The first 75 are shown. Outcome and reason filters apply to this table.',
 '<div class="toolbar">'+htmlSelect('outcome','Outcome',['All',...new Set(db.students.filter(r=>r.graduate).map(r=>r.outcome))])+htmlSelect('reason','Reason',['All',...new Set(db.students.map(r=>r.reason).filter(Boolean))])+'</div>'+studentsTable(filtered));
}
function unitView(u){
 const d=dataFor(u.id);
 if(u.kind==='Academic'){
  const grad=d.students.filter(r=>r.graduate&&r.seeking);
  return metrics([['Enrolled',num(sum(d.admissions,'enrolled')),'Admission records'],['Seat fill',pct(sum(d.admissions,'enrolled'),sum(d.admissions,'seats')),'Enrolled / capacity'],['Verified joining',pct(sum(grad,'joined'),grad.length),'Graduating job seekers'],['Fee collected',money(sum(d.fin,'collected')),'Filtered financial periods']])+
  grid(panel('Admission funnel',u.programme,admissionChart(d.admissions)),panel('Department intelligence','Actions for the selected department.',alertCards(signals(d,u.id))))+
  grid(panel('Placement milestones','Graduating job seekers.',placementChart(grad)),panel('Career outcomes','Graduation cohort only.',outcomeChart(d.students.filter(r=>r.graduate))))+
  panel('Student records','First 75 matching profiles.',studentsTable(d.students));
 }
 const done=sum(d.ops,'completed'),total=sum(d.ops,'total'), current=total?100*done/total:null, sample=d.ops[0]||db.operations.find(r=>r.unit===u.id);
 const alerts=current!==null&&current<sample.target?[signal('office-'+u.id,'Completion is below target',num(total-done)+' outstanding out of '+num(total)+' due. Completion is '+pct(done,total)+'.',u.name+' Lead',sample.action,+current.toFixed(1),sample.target)]:[];
 const periods=years.map(y=>{const r=d.ops.filter(x=>x.year===y);return [y,sum(r,'total')?100*sum(r,'completed')/sum(r,'total'):0,pct(sum(r,'completed'),sum(r,'total'))];});
 return metrics([[sample.completed_label,num(done),'Selected reporting periods'],[sample.total_label,num(total),'Selected reporting periods'],['Completion rate',pct(done,total),'Completed / due'],['Target',sample.target+'%','Demo service benchmark']])+
 grid(panel('Completion by financial year','Weighted by the number of cases due.',chart(periods,100)),panel('Intelligence & next actions','Service follow-up for this office.',alertCards(alerts)))+
 panel('Monthly operating records','Underlying synthetic service volumes.',table(['FY','Month','Completed','Due','Completion'],d.ops.map(r=>[r.year,new Date(2000,r.month-1).toLocaleString('en',{month:'short'}),num(r.completed),num(r.total),pct(r.completed,r.total)].map(esc))));
}
function directory(){
 const list=db.units.filter(u=>(state.group==='All'||u.group===state.group)&&[u.name,u.group,u.programme].join(' ').toLowerCase().includes(state.query.toLowerCase()));
 return panel('Campus units','','<div class="toolbar"><label>Find a unit<input id="query" value="'+esc(state.query)+'" placeholder="Search units or programmes"></label>'+htmlSelect('group','Group',['All',...new Set(db.units.map(u=>u.group))])+'</div><div id="directory-results">'+directoryResults(list)+'</div>');
}
function directoryResults(list){
 return '<p>'+num(list.length)+' units</p><div class="directory">'+list.map(u=>'<article class="unit"><small>'+esc(u.group)+'</small><b>'+esc(u.name)+'</b><a href="#unit/'+u.id+'">Open scorecard ↗</a></article>').join('')+'</div>';
}
function records(){
 return panel('Assigned interventions','Actions are saved in this browser. Verification requires a measured result and supporting reference.',
 btn('Export actions CSV','id="export"')+(actions.length?actions.map((a,i)=>'<article class="action"><b>'+esc(a.title)+'</b><p>'+esc(a.next)+'</p><p>Baseline '+esc(a.baseline)+'% · Target '+esc(a.direction||'at least')+' '+esc(a.target)+'%</p><form class="toolbar" data-action="'+i+'"><label>Owner<input name="owner" value="'+esc(a.owner)+'" required></label><label>Due date<input name="due" type="date" value="'+esc(a.due)+'" required></label><label>Status<select name="status">'+['Open','Assigned','In Progress','Verified'].map(s=>'<option'+(s===a.status?' selected':'')+'>'+s+'</option>').join('')+'</select></label><label>Measured %<input name="measured" type="number" min="0" max="100" step="0.1" value="'+esc(a.measured)+'"></label><label>Evidence reference<input name="proof" value="'+esc(a.proof)+'"></label><button>Save action</button></form></article>').join(''):'<p>Add an intervention from any intelligence card to begin.</p>'));
}
function simulator(d){
 const n=sum(d.students,'shortlisted'), baseline=sum(d.students,'assessment'), interviews=sum(d.students,'interviewed'), offers=sum(d.students,'offered');
 const projected=Math.round(n*state.scenario/100);
 return panel('Assessment conversion scenario','The scenario applies the selected clearance rate to current shortlisted students, then holds interview and offer conversion rates constant.',
 '<div class="toolbar"><label>Assumed assessment clearance %<input id="scenario" type="number" min="0" max="100" value="'+state.scenario+'"></label>'+btn('Calculate','id="calculate"')+'</div>'+
 table(['Stage','Baseline','Projected'],[['Shortlisted',n,n],['Clear assessment',baseline,projected],['Interviewed',interviews,baseline?Math.round(projected*interviews/baseline):'—'],['Offers',offers,baseline?Math.round(projected*offers/baseline):'—']]));
}
function getPage(){const part=location.hash.slice(1).split('/');return part[0]==='unit'&&lookup[part[1]]?['unit',lookup[part[1]]]:[pages[part[0]]?part[0]:'overview'];}
function render(){
 evidence=new Map();
 const [page,u]=getPage(), meta=u?[u.name,u.group,u.kind==='Office'?'Operating performance and service follow-up.':u.programme]:pages[page];
 by('nav').innerHTML=Object.entries(pages).map(([k,[name,,,icon]])=>'<a href="#'+k+'"'+((page===k||page==='unit'&&k==='directory')?' aria-current="page"':'')+'>'+icon+' &nbsp;'+name+'</a>').join('');
 by('title').textContent=meta[0];by('eyebrow').textContent=meta[1];by('subtitle').textContent=meta[2];
 by('filters').hidden=['actions','directory','presentation'].includes(page);
 by('filters').style.display=by('filters').hidden?'none':'';
 const office=u?.kind==='Office';
 by('filters').innerHTML=htmlSelect('year',office?'Financial year':'Cohort / reporting year',['All',...years])+
 (!u?htmlSelect('school','School',['All',...new Set(db.units.filter(x=>x.kind==='Academic').map(x=>x.group))]):'')+
 (['journey','history','placements','simulator'].includes(page)?htmlSelect('route','Student admission route',['All',...new Set(db.students.map(r=>r.route))]):'')+
 (['overview','unit'].includes(page)?htmlSelect('cutoff','Financial period',['Full year','6 Jun FYTD','9 Sep FYTD','11 Nov FYTD','12 Dec FYTD','3 Mar FYTD']):'')+btn('Reset filters','id="reset"');
 const d=dataFor(u?.id);
 by('view').innerHTML=({overview,journey,history:historyView,placements,directory,presentation:briefingView,actions:records,simulator,unit:()=>unitView(u)})[page](d);
}
function notify(message){by('notice').textContent=message;clearTimeout(notify.timer);notify.timer=setTimeout(()=>by('notice').textContent='',2700);}
function persist(){try {localStorage.setItem('campusledger-actions-v1',JSON.stringify(actions));return true;} catch {notify('Browser storage is unavailable. Export your changes before closing.');return false;}}
function download(name,content,type){
 const url=URL.createObjectURL(new Blob([content],{type})); const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),500);
}
function dialog(title,body){
 const el=by('detail'); el.innerHTML='<form method="dialog"><button aria-label="Close details">Close ×</button></form><h2>'+esc(title)+'</h2>'+body;if(!el.open)el.showModal();
 el.scrollTop=0;
}
function student(id){
 const r=db.students.find(x=>x.id===id); if(!r)return;
 dialog(r.id,table(['Journey milestone','Recorded value'],[
 ['Admission',r.year+' · '+lookup[r.unit].name+' · '+r.route],['Attendance',r.attendance+'%'],['Backlogs',r.backlogs],['Career readiness',r.readiness+'/100'],['Internship',r.internship?'Completed':'No completion recorded'],['Recruitment stages reached',stages.filter(([k])=>r[k]).map(([,v])=>v).join(' → ')||'None recorded'],['Outcome',r.outcome],['Recorded reason',r.reason||'—']
 ].map(row=>row.map(esc)))+studentHistory(r));
}
addEventListener('hashchange',()=>{render();window.scrollTo(0,0);});
document.addEventListener('change',e=>{if(e.target.dataset.filter){state[e.target.dataset.filter]=e.target.value;render();}});
document.addEventListener('input',e=>{
 if(e.target.id!=='query')return;
 state.query=e.target.value;
 const q=state.query.toLowerCase();
 by('directory-results').innerHTML=directoryResults(db.units.filter(u=>(state.group==='All'||u.group===state.group)&&[u.name,u.group,u.programme].join(' ').toLowerCase().includes(q)));
});
document.addEventListener('submit',e=>{
 const index=e.target.dataset.action;if(index===undefined)return;
 e.preventDefault();const next=Object.fromEntries(new FormData(e.target));next.proof=next.proof.trim();next.owner=next.owner.trim();
 if(!next.owner){notify('Enter an action owner.');return;}
 if(next.status==='Verified'&&(!next.proof||next.measured==='')){notify('Add a measured result and evidence reference.');return;}
 Object.assign(actions[index],next);if(persist())notify('Action saved');
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.id==='reset'){Object.assign(state,{year:'All',school:'All',route:'All',cutoff:'Full year',reason:'All',outcome:'All'});render();}
 if(b.id==='calculate'){const input=by('scenario');if(input.reportValidity()&&input.value!==''){state.scenario=Number(input.value);render();}}
 if(b.dataset.student)student(b.dataset.student);
 const item=evidence.get(b.dataset.evidence||b.dataset.add);
 if(item&&b.dataset.evidence)dialog(item.title,'<p>'+esc(item.description)+'</p><p>'+esc(item.next)+'</p>'+(item.history?historyEvidence(item):item.rows.length?studentsTable(item.rows):'<p>Review the aggregate records in the relevant scorecard.</p>'));
 if(item&&b.dataset.add){
  if(actions.some(a=>a.id===item.id)){location.hash='actions';return;}
  const {rows,history,...rest}=item;
  const due=new Date(Date.now()+7*86400000).toISOString().slice(0,10);
  actions.push({...rest,due,status:'Open',measured:'',proof:''});
  if(persist())notify('Added to Action Register');render();
 }
 if(b.id==='export'){
  const keys=['title','owner','due','status','baseline','target','measured','proof','next'];
  const csv=x=>'"'+String(x??'').replaceAll('"','""').replace(/^[=+@-]/,"'$&")+'"';
  download('campusledger_actions.csv',[keys.join(','),...actions.map(a=>keys.map(k=>csv(a[k])).join(','))].join('\n'),'text/csv');
 }
 if(b.id==='brief'){
  const [page,unit]=getPage();
  const current=dataFor(unit?.id);
  const list=unit?.kind==='Office'?[...evidence.values()]:signals(current,unit?.id);
  const lines=['CAMPUSLEDGER 360 | REGISTRAR’S WEEKLY BRIEF','Synthetic university data','Scope: '+[unit?.name||state.school,state.year,state.cutoff].join(' / '),'',...list.slice(0,5).flatMap(x=>[x.title,x.description,'Next action: '+x.next,'Owner: '+x.owner,'']),'OPEN DECISIONS',...actions.filter(a=>a.status!=='Verified').map(a=>a.title+' | '+a.owner+' | '+a.due),'VERIFIED OUTCOMES',...actions.filter(a=>a.status==='Verified').map(a=>a.title+' | '+a.baseline+'% → '+a.measured+'% | '+a.proof)];
  download('campusledger_weekly_brief.txt',lines.join('\n'),'text/plain');
 }
});
