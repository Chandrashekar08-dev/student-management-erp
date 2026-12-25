"""Smart Academic Performance Analytics & Early-Warning Prediction Engine."""
from collections import defaultdict
from django.db.models import Avg, Count, Q

from .models import AssignmentSubmission, AttendanceRecord, ExamResult, Student


def compute_student_analytics(student):
    """
    Predict academic performance & risk level using historical exam marks,
    subject-wise attendance, assignment submission performance, and trend slope.
    Returns a dictionary suitable for JSON API responses.
    """
    # Attendance calculation
    att_qs = AttendanceRecord.objects.filter(student=student)
    total_classes = att_qs.count()
    present_count = att_qs.filter(status='present').count()
    leave_count = att_qs.filter(status='leave').count()
    absent_count = att_qs.filter(status='absent').count()
    attendance_pct = round(((present_count + leave_count * 0.5) / total_classes) * 100, 1) if total_classes > 0 else 80.0

    # Exam results history
    results = list(
        ExamResult.objects.filter(student=student)
        .select_related('exam', 'exam__subject')
        .order_by('exam__exam_date')
    )
    pct_scores = []
    grade_points = []
    for r in results:
        max_m = float(r.exam.max_marks) if r.exam.max_marks else 100.0
        pct = (float(r.marks_obtained) / max_m) * 100.0 if max_m > 0 else 0.0
        pct_scores.append(pct)
        grade_points.append(float(r.grade_point))

    avg_marks_pct = round(sum(pct_scores) / len(pct_scores), 1) if pct_scores else 70.0
    current_gpa = round(sum(grade_points) / len(grade_points), 2) if grade_points else 7.0

    # Simple linear trend over recent exam scores (percentage points per exam)
    trend_slope = 0.0
    if len(pct_scores) >= 2:
        n = len(pct_scores)
        x_mean = (n - 1) / 2.0
        y_mean = sum(pct_scores) / n
        num = sum((i - x_mean) * (y - y_mean) for i, y in enumerate(pct_scores))
        den = sum((i - x_mean) ** 2 for i in range(n))
        trend_slope = round(num / den, 2) if den else 0.0

    # Assignment performance
    subs = AssignmentSubmission.objects.filter(student=student).select_related('assignment')
    total_subs = subs.count()
    late_subs = subs.filter(status='late').count()
    graded_subs = [s for s in subs if s.marks_awarded is not None and s.assignment.max_marks > 0]
    if graded_subs:
        avg_assignment_pct = round(
            sum((float(s.marks_awarded) / float(s.assignment.max_marks)) * 100.0 for s in graded_subs) / len(graded_subs),
            1,
        )
    else:
        avg_assignment_pct = avg_marks_pct

    # Weighted performance prediction model (0-100 scale)
    raw_predicted_pct = (
        0.55 * avg_marks_pct
        + 0.25 * attendance_pct
        + 0.15 * avg_assignment_pct
        + 0.05 * max(0.0, min(100.0, avg_marks_pct + trend_slope * 3.0))
    )
    # Penalty for frequent late submissions
    if total_subs > 0 and late_subs / total_subs > 0.35:
        raw_predicted_pct -= 3.5

    predicted_score = round(max(0.0, min(100.0, raw_predicted_pct)), 1)
    predicted_gpa = round(max(0.0, min(10.0, predicted_score / 10.0)), 2)

    # Risk stratification & actionable support recommendations
    reasons = []
    if attendance_pct < 75:
        reasons.append(f'Low attendance ({attendance_pct}% < 75% threshold)')
    if avg_marks_pct < 55:
        reasons.append(f'Below-average exam scores ({avg_marks_pct}%)')
    if trend_slope < -4.0:
        reasons.append(f'Declining score trend ({trend_slope:+.1f}% per exam)')
    if avg_assignment_pct < 60:
        reasons.append(f'Low assignment score average ({avg_assignment_pct}%)')
    if late_subs >= 2:
        reasons.append(f'{late_subs} late assignment submissions')

    if predicted_score < 55 or (attendance_pct < 65 and avg_marks_pct < 60):
        risk_level = 'high'
        risk_label = 'Needs Immediate Support'
        recommendation = 'Schedule faculty mentoring, remedial classes, and notify parent/guardian.'
    elif predicted_score < 70 or attendance_pct < 75 or trend_slope < -4.0:
        risk_level = 'medium'
        risk_label = 'Monitor Closely'
        recommendation = 'Recommend weekly check-ins, targeted practice sets, and attendance improvement.'
    else:
        risk_level = 'low'
        risk_label = 'On Track'
        recommendation = 'Encourage participation in advanced projects, competitions, or peer tutoring.'

    if not reasons:
        reasons.append('Strong attendance and consistent exam performance')

    return {
        'student_id': student.id,
        'roll_number': student.roll_number,
        'student_name': student.user.full_name,
        'department': student.department.code,
        'course': student.course.code,
        'semester': student.semester.label,
        'section': student.section,
        'attendance_pct': attendance_pct,
        'total_classes': total_classes,
        'absent_count': absent_count,
        'avg_marks_pct': avg_marks_pct,
        'current_gpa': current_gpa,
        'avg_assignment_pct': avg_assignment_pct,
        'trend_slope': trend_slope,
        'predicted_score': predicted_score,
        'predicted_gpa': predicted_gpa,
        'risk_level': risk_level,
        'risk_label': risk_label,
        'reasons': reasons,
        'recommendation': recommendation,
        'exams_analyzed': len(results),
    }


def get_smart_analytics_overview(queryset=None):
    """Aggregate analytics across all students (or filtered queryset)."""
    students = (
        queryset
        if queryset is not None
        else Student.objects.filter(status='active').select_related('user', 'department', 'course', 'semester')
    )
    records = [compute_student_analytics(s) for s in students]

    risk_counts = {'high': 0, 'medium': 0, 'low': 0}
    dept_buckets = defaultdict(lambda: {'scores': [], 'attendance': [], 'at_risk': 0, 'count': 0})

    for rec in records:
        risk_counts[rec['risk_level']] += 1
        d = dept_buckets[rec['department']]
        d['scores'].append(rec['predicted_score'])
        d['attendance'].append(rec['attendance_pct'])
        d['count'] += 1
        if rec['risk_level'] in ('high', 'medium'):
            d['at_risk'] += 1

    dept_summary = [
        {
            'department': code,
            'students': vals['count'],
            'avg_predicted_score': round(sum(vals['scores']) / len(vals['scores']), 1) if vals['scores'] else 0,
            'avg_attendance': round(sum(vals['attendance']) / len(vals['attendance']), 1) if vals['attendance'] else 0,
            'at_risk_count': vals['at_risk'],
        }
        for code, vals in sorted(dept_buckets.items())
    ]

    # Sort at-risk students first
    risk_order = {'high': 0, 'medium': 1, 'low': 2}
    records.sort(key=lambda x: (risk_order[x['risk_level']], x['predicted_score']))

    avg_predicted = round(sum(r['predicted_score'] for r in records) / len(records), 1) if records else 0
    avg_att = round(sum(r['attendance_pct'] for r in records) / len(records), 1) if records else 0

    return {
        'summary': {
            'total_analyzed': len(records),
            'high_risk_count': risk_counts['high'],
            'medium_risk_count': risk_counts['medium'],
            'low_risk_count': risk_counts['low'],
            'avg_predicted_score': avg_predicted,
            'avg_attendance_pct': avg_att,
        },
        'risk_distribution': [
            {'name': 'High Risk', 'value': risk_counts['high'], 'key': 'high'},
            {'name': 'Medium Risk', 'value': risk_counts['medium'], 'key': 'medium'},
            {'name': 'On Track', 'value': risk_counts['low'], 'key': 'low'},
        ],
        'department_summary': dept_summary,
        'students': records,
    }
