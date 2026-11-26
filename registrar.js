'use strict';

const archive = window.STUDENT_HISTORY;
const review = {query:'', period:'Current', status:'All', page:0};
const periodOptions = ['Current','Historical',...new Set(
 Object.values(archive.records).flatMap(rows=>rows.map(row=>row[0]))
)].filter(key=>key!==archive.asOf).sort((a,b)=>{
 const fixed=['Current','Historical'];
 return (fixed.includes(a)?fixed.indexOf(a):2)-(fixed.includes(b)?fixed.indexOf(b):2)||b.localeCompare(a);
});
const perPage=25;
const average = values => values.length ? values.reduce((a,b)=>a+b,0)/values.length : null;
const displayAverage = (value,suffix='') => value===null?'—':value.toFixed(1)+suffix;
const shortDate = value => new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value));
const labelStudent = student => [student.id,lookup[student.unit].name,student.year];

function registrarLinks(){
 return '<section class="review-strip"><div><strong>Registrar review</strong><p>Follow past-to-current academic records and graduate outcomes.</p></div><a href="#history">Open student records →</a><a href="#presentation">Open briefing →</a></section>';
}

function selectedStudentRows(students){
 const q=review.query.trim().toLowerCase();
 const pairs=[];
 for(const student of students){
  if(q&&!labelStudent(student).join(' ').toLowerCase().includes(q)) continue;
  const source=archive.records[student.id];
  const rows=review.period==='Current'?source.slice(-1):
    review.period==='Historical'?source.slice(0,-1):source.filter(row=>row[0]===review.period);
  for(const row of rows){
   if(review.status==='All'||review.status===row[2]) pairs.push([student,row]);
  }
 }
 return pairs;
}

function matchingTrend(students){
 const records=students
  .map(s=>[s,archive.records[s.id].filter(row=>row[2]==='Active')])
  .filter(([,active])=>active.length>1);
 const changes=records.map(([s,rows])=>[s,rows.at(-2),rows.at(-1)]);
 const declines=changes.filter(([,previous,latest])=>latest[3]-previous[3]<=-8);
 if(!declines.length) return {n:changes.length,declines,insight:null};
 const rate=100*declines.length/changes.length;
 const insight=signal('historical-attendance','Attendance has declined by 8 points or more',
  num(declines.length)+' of '+num(changes.length)+' students with two active records met the review threshold. Each comparison uses that student’s two latest active records.',
  'HOD + Student Success Lead',
  'Ask programme coordinators to review dated attendance records and capture barriers. Recheck the rate at the next academic review.',
  +rate.toFixed(1),5,declines.map(([s])=>s),'High priority','at most');
 insight.history=declines;
 return {n:changes.length,declines,insight};
}

function historyView(d){
 const students=d.students, trend=matchingTrend(students);
 const active=students.filter(s=>archive.records[s.id].at(-1)[2]==='Active');
 const count=students.reduce((sum,s)=>sum+archive.records[s.id].length-1,0);
 return metrics([
  ['Current student records',num(students.length),'Snapshot · '+shortDate(archive.asOf)],
  ['Historical snapshots',num(count),'Prior dated records from the same IDs'],
  ['Currently active',num(active.length),'Academic status at the snapshot date'],
  ['Matched attendance reviews',num(trend.declines.length),'Of '+num(trend.n)+' with two active records']
 ]) + grid(
  panel('Attendance across admission cohorts','Average from the latest record of currently active students. Student counts are shown with each percentage.',
   chart(years.map(year=>{
    const cohort=active.filter(s=>s.year===year);
    const value=average(cohort.map(s=>archive.records[s.id].at(-1)[3]));
    return [year+' · '+num(cohort.length)+' students',value||0,displayAverage(value,'%')];
   }),100)),
  panel('Intervention queue','Flagged records link to the dated attendance comparison.',
    alertCards(trend.insight?[trend.insight]:[]))
 ) + panel('Student records explorer','Use a student ID to open the complete timeline and compare an earlier record with the latest snapshot.',
   '<div id="history-controls" class="toolbar">'+historyControls()+'</div><div id="history-results">'+historyResults(students)+'</div>');
}

function historyControls(){
 const select=(key,label,values)=>'<label>'+label+'<select data-review="'+key+'">'+values.map(value=>
  '<option value="'+esc(value)+'"'+(review[key]===value?' selected':'')+'>'+esc(/^\d/.test(value)?shortDate(value):value)+'</option>').join('')+'</select></label>';
 return '<label>Student ID or department<input id="student-search" value="'+esc(review.query)+'" placeholder="Search records"></label>'+
 select('period','Record period',periodOptions)+select('status','Academic status',['All','Active','Graduated'])+
 btn('Export filtered records','data-history-export');
}

function historyResults(students){
 const records=selectedStudentRows(students);
 const pages=Math.max(1,Math.ceil(records.length/perPage));
 review.page=Math.min(review.page,pages-1);
 const start=review.page*perPage;
 return '<div class="record-count" aria-live="polite">'+num(records.length)+' matching records · Page '+(review.page+1)+' of '+pages+'</div>'+
 table(['Student ID','Department','Admission cohort','Record date','Status','Attendance','Backlogs','Term GPA','Career outcome',''],
  records.slice(start,start+perPage).map(([s,r])=>[
   ...labelStudent(s),shortDate(r[0]),r[2],r[3].toFixed(1)+'%',r[4],r[6].toFixed(2),r[9]
  ].map(esc).concat(btn('Open timeline','data-student="'+esc(s.id)+'"')))) +
 '<div class="toolbar">'+btn('Previous','data-history-page="-1"'+(!review.page?' disabled':''))+' '+
 btn('Next','data-history-page="1"'+(review.page+1>=pages?' disabled':''))+'</div>';
}

function studentHistory(student){
 const rows=archive.records[student.id];
 const current=rows.at(-1);
 const prior=rows.at(-2);
 const delta=prior===undefined?null:current[3]-prior[3];
 return '<h3>Past and current academic records</h3><p class="muted">Latest record '+esc(shortDate(current[0]))+
  ' · '+(delta===null?'First snapshot for this student':('Attendance change vs prior record '+(delta>0?'+':'')+delta.toFixed(1)+' pp'))+'</p>'+
  chart(rows.map(r=>[shortDate(r[0]),r[3],r[3].toFixed(1)+'%']),100)+
  table(['Record date','Term','Status','Attendance','Backlogs','Readiness','GPA','Credits','Career status'],
   rows.slice().reverse().map(r=>[shortDate(r[0]),r[1],r[2],r[3].toFixed(1)+'%',r[4],r[5]+'/100',r[6].toFixed(2),r[7],r[9]].map(esc)));
}

function historyEvidence(item){
 return table(['Student','Department','Prior record','Prior attendance','Latest active record','Latest attendance','Change',''],
  item.history.slice(0,75).map(([s,p,c])=>[
   s.id,lookup[s.unit].name,shortDate(p[0]),p[3].toFixed(1)+'%',shortDate(c[0]),c[3].toFixed(1)+'%',(c[3]-p[3]).toFixed(1)+' pp'
  ].map(esc).concat(btn('Open timeline','data-student="'+esc(s.id)+'"'))));
}

function briefingView(){
 const stops=[
  ['overview','Campus position','Review seat fill, fees, placement joining, and institutional service completion.'],
  ['history','Student progression','Use the attendance review to trace two dated records for the same student.'],
  ['placements','Career outcomes','Show who joined, who remains unplaced, and where the evidence points.'],
  ['actions','Intervention accountability','Assign an owner and due date, then verify the outcome against an evidence reference.'],
  ['directory','Department coverage','Open an academic department or office scorecard from the directory.'],
  ['simulator','Planning decision','Compare the baseline against a change in assessment clearance.']
 ];
 return '<div class="briefing-hero"><p>DEMONSTRATION · '+esc(shortDate(archive.asOf).toUpperCase())+
  '</p><h2>University performance and student progression</h2><p>Follow one finding from the campus scorecard to the supporting record, the assigned action, and the outcome review.</p></div>'+
  '<div class="briefing-grid">'+stops.map(([key,title,copy])=>'<article class="panel"><h2>'+esc(title)+'</h2><p>'+esc(copy)+
  '</p><a href="#'+key+'">Open '+esc(pages[key][0])+' →</a></article>').join('')+'</div>'+
  panel('How to interpret the demonstration','This campus and its records are fictional. Attendance alerts use a transparent review threshold. Placement reasons come from synthetic records. Scenario outputs are illustrative.', '<a href="HOD_Demo_Guide.html" target="_blank" rel="noopener">Open printable HOD demonstration guide ↗</a>');
}

function updateHistoryResults(){
 const results=by('history-results');
 if(results)results.innerHTML=historyResults(dataFor().students);
}
document.addEventListener('input',event=>{
 if(event.target.id==='student-search'){
  review.query=event.target.value;review.page=0;updateHistoryResults();
 }
});
document.addEventListener('change',event=>{
 const key=event.target.dataset.review;
 if(key){review[key]=event.target.value;review.page=0;updateHistoryResults();}
});
document.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(!button)return;
 if(button.id==='reset'){
  Object.assign(review,{period:'Current',status:'All',query:'',page:0});
  if(getPage()[0]==='history')render();
 }
 if(button.dataset.historyPage){review.page+=Number(button.dataset.historyPage);updateHistoryResults();}
 if(button.hasAttribute('data-history-export')){
  const rows=selectedStudentRows(dataFor().students);
  const quote=value=>'"'+String(value).replaceAll('"','""')+'"';
  download('campusledger_student_records.csv',[
   'student_id,department,admission_cohort,record_date,term,status,attendance,backlogs,readiness,term_gpa,credits,internship,career_outcome',
   ...rows.map(([s,r])=>[...labelStudent(s),...r].map(quote).join(','))
  ].join('\n'),'text/csv;charset=utf-8');
 }
});
render();
