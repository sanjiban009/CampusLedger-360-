# CampusLedger 360

An offline university intelligence and action centre built for a fictional multidisciplinary Indian campus. All records, benchmarks, outcomes and staffing roles are synthetic. School groupings and operating units are an illustrative model.

![Executive Command Center](screenshots/01-command-center.png)
![Placement Diagnostics](screenshots/03-placement.png)

## Open or publish

- Extract the ZIP. Double-click `index.html` in current Chrome, Edge, Firefox or Safari. JavaScript loads data from local files and requires no network connection.
- Upload the extracted project contents to a GitHub repository. In Settings → Pages, select **Deploy from a branch**, then select your branch and **/ (root)**.
- For consistent browser storage on your own computer, run `python3 -m http.server 8000` in this folder and open `http://localhost:8000`.
- Install the workbook build dependency with `python3 -m pip install -r requirements.txt`. Edit the Excel source in `data/`, then run `python3 build.py`. Running `python3 build.py --generate` replaces the workbook with the original deterministic demo.

## Walkthrough

1. Open **Command Center**, select a school, and inspect the backlog alert. Follow the student records and open a student journey for a supporting example.
2. Open **Placement Diagnostics** and compare the recruitment funnel with the reason distribution. Filter evidence records by outcome or recorded reason.
3. Add a placement action. Assign an owner, set a due date, and set it to In Progress. To verify it, enter a measured percentage and an evidence reference. Reload and confirm the update persisted. Export the action register and weekly brief.
4. Search the **University Directory** for IQAC, Nursing, or Library and compare the applicable scorecard.
5. Open the **What-If Simulator**, enter an assessment clearance scenario, and compare projected interviews and offers. The scenario preserves baseline downstream conversion rates and is illustrative.

## Data and definitions

| Sheet | Grain and fields |
|---|---|
| Units | One academic department or office per ID. Includes group, display name, unit type, and programme label. |
| Students | One record per synthetic student. Includes admission year, unit, route, attendance, backlog count, readiness score, internship flag, recruitment milestones, outcome and recorded reason. |
| Admissions | One record per academic group and admission cohort, with enquiries, applications, admission offers, enrolments and seat capacity. |
| Operations | One office-month per financial year, with completed and due cases, a service benchmark and a suggested follow-up. |
| Finance | One academic department-month per financial year, with fees due and amount collected in rupees. |

- Seat fill = enrolled ÷ seats. Fee realization = collected ÷ due. Office completion = completed ÷ due. Regional formatting uses Indian digit grouping.
- Placement joining rate = distinct verified campus joiners ÷ distinct graduating job seekers. Outcome counts include graduates outside campus placement. Pipeline stages count student IDs and are nested in the demo.
- Academic cohort filters use admission year. Financial filters use the April–March reporting calendar. FYTD uses the selected cutoff month. Full-year 2026–27 figures are simulated.
- Admission route filters apply to individual student records. School filters apply to academic measures. Shared campus-office metrics are institution-wide. The table shows up to 75 matched student records.
- Signals are transparent threshold rules, not a predictive model or a live AI service. Follow-up values are entered by the user and verified against a user-provided reference.
- The public dashboard is static. Action storage is specific to the current browser profile and site origin. Export CSV to carry a copy across devices.

## Institutional references

The fictional directory draws on publicly described subject areas and university functions. It is not an official mapping of Brainware's current organization.

- [Brainware University public self-disclosure](https://www.brainwareuniversity.ac.in/pdfs/mandatory-disclosure.pdf)
- [Brainware University degree programmes](https://www.brainwareuniversity.ac.in/degree-programmes/)
- [Brainware University annual report 2022–23](https://www.brainwareuniversity.ac.in/pdfs/annual-report/AnnualReport2022-2023.pdf)

The coverage matrix is in `data/coverage.csv`.

## Registrar and HOD demonstration

Open [the printable demonstration guide](HOD_Demo_Guide.html), then use **Registrar Briefing** for the walkthrough. Open **Student Records** to review the latest snapshot, historical rows or a specific reporting date. Search by synthetic student ID or department, filter by academic status, page through the results and export the full filtered set.

![Student Records](screenshots/09-student-records.png)
![Student Timeline](screenshots/10-student-timeline.png)

| History source | Meaning |
|---|---|
| `data/Student_History.csv` | 44,931 dated snapshots linked to 11,083 workbook student IDs, including 33,848 prior snapshots and one current snapshot for every student on 26 Nov 2026. Open this CSV in Excel to inspect or update it. |
| Student timeline | Academic status, attendance, backlog count, readiness, term GPA, cumulative credits, internship indicator, and career status at the recorded date. |
| Attendance review | The numerator is the number of students whose attendance declined at least 8 percentage points between their two latest active records. The denominator includes only students with two active records. |

Run `python3 build.py` after editing Excel or the history CSV. Run `python3 build.py --refresh-history` if you deliberately want to recreate the CSV from the current workbook and discard its previous snapshot edits. The workbook contains the original summary measures used by the campus and placements pages. Historical comparisons use the dated CSV. Keep the sources consistent when editing the latest values for a student. All 26 Nov snapshots and term history values are simulated.
