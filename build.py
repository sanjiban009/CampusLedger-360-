"""Generate the demo workbook or rebuild the offline data bundle."""
import json, random, sys
from student_history import AS_OF, history_bundle
from pathlib import Path
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill

ROOT = Path(__file__).resolve().parent
BOOK = ROOT/'data'/'CampusLedger_Source.xlsx'
SCHOOLS = {
 'Engineering':['Computer Science & Engineering','CSE – AI & Machine Learning','CSE – Cybersecurity & Data Science','Civil Engineering','Electrical Engineering','Electronics & Communication','Mechanical Engineering'],
 'Computational & Applied Sciences':['Computer Applications','Mathematics','Physics','Chemistry','Cyber Science & Networking'],
 'Management & Commerce':['Management','Commerce','Hospital Management'],
 'Biotechnology & Biosciences':['Biotechnology','Microbiology','Food & Nutrition'],
 'Health Sciences':['Allied Health Sciences','Nursing','Pharmaceutical Technology','Optometry','Physiotherapy','Medical Laboratory Technology'],
 'Humanities & Media':['English & Literary Studies','Psychology','Media Science & Journalism','Multimedia'],
 'Law':['Law'], 'Agriculture':['Agriculture']
}
OFFICES = {
 'Leadership & Governance':'Vice-Chancellor|Registrar|Academic Council|Institutional Planning|Statutory Committees',
 'Admissions & Outreach':'Admissions|Counselling & Outreach|Marketing|International Relations',
 'Academic Services':'Controller of Examinations|Timetabling|Student Records|Convocation',
 'Finance & People':'Finance & Accounts|Scholarships|Human Resources|Faculty Development|Procurement|Stores & Assets',
 'Research & Quality':'Research & Development|Doctoral Studies|IQAC|Accreditation & Rankings|Research Ethics',
 'Careers & Partnerships':'Training & Placement|Internships|Industry Relations|Alumni Relations|Incubation',
 'Student Support':'Student Affairs|Mentoring & Counselling|Grievance Redressal|Anti-Ragging|Internal Complaints Committee|Accessibility & Equal Opportunity|Sports & Clubs|Social Outreach',
 'Campus Services':'Library|IT & ERP|Laboratories|Hostel|Mess|Transport|Security|Facilities & Maintenance|Health Centre|Sustainability'
}
METRICS = {
 'Leadership & Governance':('Decisions closed','Decisions due','Review overdue decisions and confirm accountable owners.'),
 'Admissions & Outreach':('Cases completed','Cases assigned','Follow up pending applicants and review conversion by channel.'),
 'Academic Services':('Requests completed on time','Requests due','Prioritize overdue academic service requests and reconcile the queue.'),
 'Finance & People':('Transactions closed on time','Transactions due','Review aged pending transactions and clear approval bottlenecks.'),
 'Research & Quality':('Evidence milestones completed','Evidence milestones due','Assign owners to overdue evidence and confirm submission dates.'),
 'Careers & Partnerships':('Employer or student cases completed','Cases due','Prioritize pending relationships and student follow-ups.'),
 'Student Support':('Requests resolved within SLA','Requests due','Review aggregate overdue cases and allocate support capacity.'),
 'Campus Services':('Service requests resolved within SLA','Service requests due','Reassign open tickets and review coverage during peak hours.')
}
OFFICE_KPIS = {
 'Controller of Examinations':('Result batches published on time','Result batches due','Review result batches pending moderation and confirm release dates.'),
 'Library':('Requests fulfilled on time','Circulation and access requests due','Review reservation and digital access queues with the library team.'),
 'IT & ERP':('Incidents resolved within SLA','Incidents due','Triage ageing ERP and connectivity tickets and assign escalations.'),
 'Laboratories':('Practical sessions delivered','Practical sessions scheduled','Review missed sessions and allocate alternate labs or instructors.'),
 'Hostel':('Accommodation requests closed','Accommodation requests due','Reconcile the waitlist against room capacity and accepted allotments.'),
 'Transport':('Trips operated on schedule','Trips scheduled','Review delay patterns and adjust routes or vehicle allocation.'),
 'Facilities & Maintenance':('Work orders completed on time','Work orders due','Prioritize ageing maintenance requests and confirm vendor availability.'),
 'Scholarships':('Decisions released on time','Applications due for decision','Reconcile missing documents and assign pending approvals.'),
 'Procurement':('Purchase requests closed on time','Purchase requests due','Review pending purchase approvals and vendor commitments.'),
 'Human Resources':('Hiring and HR cases closed on time','Hiring and HR cases due','Escalate ageing hiring and onboarding approvals.'),
 'IQAC':('Evidence submissions validated','Evidence submissions due','Assign evidence gaps to offices and verify uploaded documents.'),
 'Research & Development':('Grant milestones completed','Grant milestones due','Follow up overdue reports and check grant owners’ deadlines.'),
 'Training & Placement':('Recruitment follow-ups completed','Recruitment follow-ups due','Review pending student and employer follow-ups by drive.'),
 'Grievance Redressal':('Cases resolved within SLA','Cases due for resolution','Prioritize overdue cases using aggregate queue counts.'),
 'Admissions':('Admission cases completed','Admission cases due','Prioritize incomplete applications and follow up on pending offers.'),
 'Finance & Accounts':('Reconciliations completed on time','Reconciliations due','Review unmatched fee receipts and clear outstanding exceptions.')
}
PROGRAMMES = {'Law':'LLB','Nursing':'BSc Nursing','Pharmaceutical Technology':'BPharm','Management':'BBA / MBA','Commerce':'BCom','Computer Applications':'BCA / MCA','Agriculture':'BSc Agriculture'}
YEARS = ['2023–24','2024–25','2025–26','2026–27']
MONTHS = list(range(4,13))+[1,2,3]
def generate():
 r=random.Random(360)
 departments=[(f'A{i+1:02}',s,d,'Academic',PROGRAMMES.get(d,('BTech' if s=='Engineering' else 'Degree')+' · '+d)) for i,(s,d) in enumerate((s,d) for s,ds in SCHOOLS.items() for d in ds)]
 offices=[(f'O{i+1:02}',s,d,'Office','') for i,(s,d) in enumerate((s,d) for s,ds in OFFICES.items() for d in ds.split('|'))]
 units=departments+offices
 students=[]; admissions=[]; operations=[]; finance=[]
 for yi,year in enumerate(YEARS):
  for di,(key,school,dept,kind,programme) in enumerate(departments):
   seats=r.randint(72,145); count=min(seats,round(seats*r.uniform(.68,.99))); offers=count+r.randint(5,32); apps=offers+r.randint(45,125)
   admissions.append([year,key,apps+r.randint(90,300),apps,offers,count,seats])
   for n in range(count):
    p=r.random(); attendance=round(max(43,min(100,r.gauss(84-(di%7)*1.4,9))),1)
    backlog=int(attendance<72 and r.random()<.62)+int(r.random()<.08)
    readiness=round(max(30,min(100,r.gauss(72-(di%5)*2,12))))
    internship=r.random()<(.68 if readiness>65 else .39)
    route=r.choice(['Direct','Counselling','Merit scholarship','Lateral entry'])
    degree_years=2 if route=='Lateral entry' else (4 if school in ['Engineering','Agriculture'] else 3)
    # Older linked students can be graduating cohorts, including lateral entry.
    graduate=yi==0 and degree_years<=3 or yi==1 and degree_years==2
    eligible=graduate and backlog==0 and attendance>=70
    seeking=graduate and p<.87
    applied=eligible and seeking and r.random()<.90
    shortlisted=applied and r.random()<(.86 if internship else .63)
    assessment=shortlisted and readiness>=58
    interviewed=assessment and r.random()<.95
    offered=interviewed and r.random()<(.81 if readiness>=72 else .54)
    accepted=offered and r.random()<.90
    joined=accepted and r.random()<.87
    reason=''
    if not graduate: outcome='Continuing studies'
    elif not seeking: outcome=r.choice(['Higher studies','Entrepreneurship','Self-sourced employment','Outcome unconfirmed'])
    elif joined: outcome='Campus placement – joined'
    elif accepted: outcome='Accepted – joining pending'
    elif not eligible:
     outcome='Seeking – ineligible'; reason='Active backlog' if backlog else 'Attendance below drive threshold'
    else:
     outcome='Eligible – still seeking'
     reason=('Offer declined' if offered else 'Interview not converted' if interviewed else 'Interview pending' if assessment else 'Assessment below cutoff' if shortlisted else 'Not shortlisted' if applied else r.choice(['Schedule conflict','Role preference','Reason unconfirmed']))
    students.append([f'{year[:4]}-{key}-{n+1:03}',year,key,route,attendance,backlog,readiness,int(internship),*[int(x) for x in [graduate,seeking,eligible,applied,shortlisted,assessment,interviewed,offered,accepted,joined]],outcome,reason])
   for m in MONTHS:
    due=round(count*r.uniform(6500,14500))
    finance.append([year,m,key,due,round(due*r.uniform(.71,.985))])
  for key,group,name,_,_ in offices:
   done_label,total_label,action=OFFICE_KPIS.get(name,METRICS[group])
   for m in MONTHS:
    total=r.randint(16,120); done=round(total*r.uniform(.68,.99))
    operations.append([year,m,key,done,total,90,done_label,total_label,action])
 w=Workbook(); w.remove(w.active)
 for name,header,rows in [
 ('Units','id group name kind programme',units),
 ('Students','id year unit route attendance backlogs readiness internship graduate seeking eligible applied shortlisted assessment interviewed offered accepted joined outcome reason',students),
 ('Admissions','year unit enquiries applications offers enrolled seats',admissions),
 ('Operations','year month unit completed total target completed_label total_label action',operations),
 ('Finance','year month unit due collected',finance)]:
  sheet=w.create_sheet(name); sheet.append(header.split())
  for row in rows: sheet.append(row)
  sheet.freeze_panes='A2'; sheet.auto_filter.ref=sheet.dimensions
  for cell in sheet[1]:
   cell.font=Font(bold=True,color='FFFFFF'); cell.fill=PatternFill('solid',fgColor='142738')
   sheet.column_dimensions[cell.column_letter].width=24
 w.save(BOOK)

if '--generate' in sys.argv: generate()
workbook=load_workbook(BOOK,read_only=True,data_only=True)
bundle={}
for sheet in workbook:
 rows=sheet.values; headers=next(rows)
 bundle[sheet.title.lower()]=[dict(zip(headers,row)) for row in rows if row[0] is not None]
(ROOT/'assets'/'data.js').write_text('window.CAMPUS = '+json.dumps(bundle,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
history = history_bundle(bundle['students'], ROOT/'data'/'Student_History.csv',
                         '--generate' in sys.argv or '--refresh-history' in sys.argv)
(ROOT/'assets'/'history.js').write_text(
    'window.STUDENT_HISTORY = '+json.dumps({'asOf':AS_OF.isoformat(),'records':history},
    ensure_ascii=False,separators=(',',':'))+';\n', encoding='utf-8')
print('Student snapshots:', sum(map(len,history.values())))
print({key:len(rows) for key,rows in bundle.items()})
