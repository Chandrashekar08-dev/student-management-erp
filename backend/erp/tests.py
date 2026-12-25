"""Automated API tests covering JWT auth, RBAC, core CRUD, timetable clash, GPA, fees, library, and analytics."""
from datetime import date, time, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from .models import (
    Book, Course, Department, Exam, ExamResult, Faculty, FeeInvoice, FeeStructure,
    ParentProfile, Room, Semester, Student, Subject, SubjectAllocation, TimetableSlot,
)

User = get_user_model()


class ERPIntegrationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(username='admin1', password='Password123', role='admin')
        self.dept = Department.objects.create(code='CSE', name='Computer Science')
        self.course = Course.objects.create(department=self.dept, code='BTECH', name='B.Tech CS')
        self.semester = Semester.objects.create(course=self.course, number=1, label='Semester 1', academic_year='2026-27', is_current=True)
        self.subject = Subject.objects.create(
            department=self.dept, course=self.course, semester=self.semester,
            code='CS101', name='Algorithms', credits=4, weekly_hours=3,
        )
        self.room = Room.objects.create(code='R101', name='Room 101', capacity=60, room_type='classroom')

        self.fac_user = User.objects.create_user(username='fac1', password='Password123', role='faculty', first_name='Priya', last_name='Nair')
        self.faculty = Faculty.objects.create(user=self.fac_user, employee_id='FAC1', department=self.dept)
        SubjectAllocation.objects.create(faculty=self.faculty, subject=self.subject, semester=self.semester, section='A')

        self.stu_user = User.objects.create_user(username='stu1', password='Password123', role='student', first_name='Aarav', last_name='Sharma')
        self.student = Student.objects.create(
            user=self.stu_user, roll_number='CS001', admission_number='ADM001',
            department=self.dept, course=self.course, semester=self.semester,
        )

        self.par_user = User.objects.create_user(username='par1', password='Password123', role='parent', first_name='Suresh', last_name='Sharma')
        self.parent = ParentProfile.objects.create(user=self.par_user, relationship='father')
        self.parent.students.add(self.student)

    def _auth(self, user):
        self.client.force_authenticate(user=user)

    def test_jwt_login_returns_tokens_and_role(self):
        res = self.client.post('/api/auth/login/', {'username': 'admin1', 'password': 'Password123'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('access', res.data)
        self.assertIn('refresh', res.data)
        self.assertEqual(res.data['user']['role'], 'admin')

    def test_rbac_student_cannot_create_department(self):
        self._auth(self.stu_user)
        res = self.client.post('/api/departments/', {'code': 'ME', 'name': 'Mechanical'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_dashboard_and_smart_analytics(self):
        self._auth(self.admin)
        dash = self.client.get('/api/dashboard/')
        self.assertEqual(dash.status_code, status.HTTP_200_OK)
        self.assertEqual(dash.data['cards']['total_students'], 1)
        analytics = self.client.get('/api/smart-analytics/')
        self.assertEqual(analytics.status_code, status.HTTP_200_OK)
        self.assertEqual(analytics.data['summary']['total_analyzed'], 1)

    def test_timetable_auto_generate_and_clash_detection(self):
        self._auth(self.admin)
        res = self.client.post('/api/timetable/auto-generate/', {'semester': self.semester.id, 'section': 'A'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['created_count'], 3)
        slot = TimetableSlot.objects.first()
        clash_res = self.client.post('/api/timetable/', {
            'semester': self.semester.id, 'section': 'A', 'subject': self.subject.id,
            'faculty': self.faculty.id, 'room': self.room.id,
            'day_of_week': slot.day_of_week, 'period_number': slot.period_number,
            'start_time': '09:00:00', 'end_time': '09:55:00', 'academic_year': '2026-27',
        }, format='json')
        self.assertEqual(clash_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_exam_result_auto_grade_and_gpa_sheet(self):
        exam = Exam.objects.create(
            title='Midterm', exam_type='midterm', semester=self.semester, subject=self.subject,
            exam_date=date.today(), start_time=time(10, 0), max_marks=Decimal('100.00'),
            pass_marks=Decimal('40.00'), is_published=True,
        )
        result = ExamResult.objects.create(exam=exam, student=self.student, marks_obtained=Decimal('92.00'))
        self.assertEqual(result.grade, 'A+')
        self.assertEqual(result.grade_point, Decimal('10.00'))

        self._auth(self.stu_user)
        sheet = self.client.get('/api/results/result-sheet/')
        self.assertEqual(sheet.status_code, status.HTTP_200_OK)
        self.assertEqual(sheet.data['gpa'], 10.0)

    def test_fee_payment_updates_invoice_status(self):
        fs = FeeStructure.objects.create(
            course=self.course, semester=self.semester, title='Sem 1 Fee',
            tuition_fee=Decimal('10000.00'), due_date=date.today() + timedelta(days=10),
        )
        inv = FeeInvoice.objects.create(student=self.student, fee_structure=fs, total_amount=fs.total_fee, due_date=fs.due_date)
        self._auth(self.admin)
        res = self.client.post('/api/fee-payments/', {
            'invoice': inv.id, 'amount': '10000.00', 'payment_method': 'upi',
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        inv.refresh_from_db()
        self.assertEqual(inv.status, 'paid')
        self.assertEqual(inv.balance_amount, Decimal('0.00'))

    def test_library_issue_and_return(self):
        book = Book.objects.create(isbn='978-0000000001', title='Test Book', author='Author', total_copies=2, available_copies=2)
        self._auth(self.admin)
        issue_res = self.client.post('/api/book-issues/', {
            'book': book.id, 'borrower': self.stu_user.id, 'due_date': str(date.today() + timedelta(days=7)),
        }, format='json')
        self.assertEqual(issue_res.status_code, status.HTTP_201_CREATED)
        book.refresh_from_db()
        self.assertEqual(book.available_copies, 1)

        ret_res = self.client.post(f'/api/book-issues/{issue_res.data["id"]}/return/', {}, format='json')
        self.assertEqual(ret_res.status_code, status.HTTP_200_OK)
        book.refresh_from_db()
        self.assertEqual(book.available_copies, 2)

    def test_parent_portal_sees_linked_student_only(self):
        self._auth(self.par_user)
        res = self.client.get('/api/parent-portal/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data['children']), 1)
        self.assertEqual(res.data['children'][0]['student']['roll_number'], 'CS001')

    def test_bulk_attendance_and_summary(self):
        self._auth(self.fac_user)
        res = self.client.post('/api/attendance/bulk-mark/', {
            'subject': self.subject.id, 'date': str(timezone.localdate()),
            'records': [{'student': self.student.id, 'status': 'present'}],
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['saved_count'], 1)
        summary = self.client.get('/api/attendance/summary/')
        self.assertEqual(summary.status_code, status.HTTP_200_OK)
        self.assertEqual(summary.data['records'][0]['percentage'], 100.0)
