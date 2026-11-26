"""Build dated synthetic student snapshots linked to stable workbook IDs."""
import csv
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path
from random import Random

AS_OF = date(2026, 11, 26)
FIELDS = (
    'student_id', 'record_date', 'term', 'status', 'attendance', 'backlogs',
    'readiness', 'term_gpa', 'credits_earned', 'internship', 'career_status'
)


def generate(students):
    for student in students:
        rand = Random(student['id'])
        cohort = int(student['year'][:4])
        academic_state = 'Graduated' if student['graduate'] else 'Active'
        end = AS_OF
        if student['graduate']:
            end = date(2026, 6, 30)
        dates = [
            date(year, month, day)
            for year in range(cohort, AS_OF.year + 1)
            for month, day in [(6, 30), (11, 26)]
            if date(cohort, 7, 1) <= date(year, month, day) <= end
        ]
        duration = len(dates)
        base_gpa = 5.4 + student['readiness'] / 30
        starting_attendance = student['attendance'] + rand.randint(-11, 9)
        starting_readiness = student['readiness'] - rand.randint(6, 23)
        previous_credits = 0
        for index, snapshot in enumerate(dates):
            final = index == duration - 1
            fraction = index / max(1, duration - 1)
            attendance = student['attendance'] if final else round(
                min(100, max(35, starting_attendance * (1 - fraction) + student['attendance'] * fraction + rand.uniform(-3, 3))), 1
            )
            readiness = student['readiness'] if final else max(0, min(100, round(
                starting_readiness * (1 - fraction) + student['readiness'] * fraction + rand.uniform(-4, 4)
            )))
            backlogs = student['backlogs'] if final else max(0, student['backlogs'] + rand.choice([-1, 0, 0, 1]))
            gpa = round(min(10, max(4, base_gpa + (attendance - 80) / 23 - backlogs * .38 + rand.uniform(-.3, .3))), 2)
            previous_credits += max(0, 20 - min(20, backlogs * 3))
            yield [student['id'], snapshot.isoformat(), index + 1,
                   academic_state if final else 'Active', attendance, backlogs, readiness,
                   gpa, previous_credits, student['internship'] if final else 0,
                   'Graduation recorded' if final and student['graduate'] else 'Continuing studies']
        if student['graduate']:
            # Keep the last academic measurements intact when the latest career status is recorded.
            yield [student['id'], AS_OF.isoformat(), duration, 'Graduated', student['attendance'],
                   student['backlogs'], student['readiness'], gpa, previous_credits,
                   student['internship'], student['outcome']]


def history_bundle(students, path, refresh=False):
    if refresh or not path.exists():
        with path.open('w', newline='', encoding='utf-8') as file:
            writer = csv.writer(file)
            writer.writerow(FIELDS)
            writer.writerows(generate(students))
    by_student = defaultdict(list)
    ids = {student['id'] for student in students}
    seen = set()
    with path.open(newline='', encoding='utf-8-sig') as file:
        for row in csv.DictReader(file):
            student_id = row['student_id']
            record_date = date.fromisoformat(row['record_date'])
            if student_id not in ids or record_date > AS_OF or (student_id, record_date) in seen:
                raise ValueError(f"Invalid or duplicate student snapshot: {student_id} {record_date}")
            seen.add((student_id, record_date))
            by_student[student_id].append([
                row['record_date'], int(row['term']), row['status'], float(row['attendance']),
                int(row['backlogs']), int(row['readiness']), float(row['term_gpa']),
                int(row['credits_earned']), int(row['internship']), row['career_status']
            ])
    if ids != by_student.keys():
        raise ValueError('Every student must have a linked snapshot.')
    for records in by_student.values():
        records.sort(key=lambda row: row[0])
        if records[-1][0] != AS_OF.isoformat():
            raise ValueError(f'Every student needs a current snapshot dated {AS_OF}.')
    return dict(by_student)
