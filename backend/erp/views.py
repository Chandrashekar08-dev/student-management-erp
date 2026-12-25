"""REST API Views for all 12 ERP modules."""
import base64
import io
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Avg, Count, Q, Sum
from django.http import FileResponse
from django.utils import timezone
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView

from .analytics import compute_student_analytics, get_smart_analytics_overview
from .models import (
    ActivityLog, Assignment, AssignmentSubmission, AttendanceRecord, Book, BookIssue,
    Course, Department, Exam, ExamResult, Faculty, FeeInvoice, FeePayment, FeeStructure,
    Notification, NotificationRead, ParentProfile, Room, Semester, Student, Subject,
    SubjectAllocation, TimetableSlot,
)
from .pdf_utils import generate_fee_receipt_pdf, generate_result_sheet_pdf
from .permissions import (
    IsAdmin, IsAdminOrFaculty, IsAdminOrFacultyWriteElseRead, IsAdminOrReadOnly, log_activity,
)
from .serializers import (
    ActivityLogSerializer, AssignmentSerializer, AssignmentSubmissionSerializer,
    AttendanceRecordSerializer, BookIssueSerializer, BookSerializer, ChangePasswordSerializer,
    CourseSerializer, DepartmentSerializer, ExamResultSerializer, ExamSerializer,
    FacultySerializer, FeeInvoiceSerializer, FeePaymentSerializer, FeeStructureSerializer,
    NotificationSerializer, ParentProfileSerializer, ProfileUpdateSerializer, RoomSerializer,
    SemesterSerializer, StudentSerializer, SubjectAllocationSerializer, SubjectSerializer,
    TimetableSlotSerializer, UserSerializer,
)
from .timetable_generator import generate_timetable

User = get_user_model()


# ---------------------------------------------------------------------------
# Auth & Profile
# ---------------------------------------------------------------------------

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['role'] = user.role
        token['full_name'] = user.full_name
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data['user'] = UserSerializer(self.user).data
        return data


class CustomTokenObtainPairView(TokenObtainPairView):
    permission_classes = [AllowAny]
    serializer_class = CustomTokenObtainPairSerializer


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        data = UserSerializer(user).data
        if user.role == 'student' and hasattr(user, 'student_profile'):
            data['student_id'] = user.student_profile.id
            data['roll_number'] = user.student_profile.roll_number
            data['department_name'] = user.student_profile.department.name
            data['semester_id'] = user.student_profile.semester_id
            data['semester_label'] = user.student_profile.semester.label
        elif user.role == 'faculty' and hasattr(user, 'faculty_profile'):
            data['faculty_id'] = user.faculty_profile.id
            data['employee_id'] = user.faculty_profile.employee_id
            data['department_name'] = user.faculty_profile.department.name
        elif user.role == 'parent' and hasattr(user, 'parent_profile'):
            data['linked_students'] = list(
                user.parent_profile.students.values('id', 'roll_number', 'user__first_name', 'user__last_name')
            )
        return Response(data)

    def patch(self, request):
        serializer = ProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        log_activity(request.user, 'Profile', 'Updated Profile', f'{request.user.full_name} updated account profile.')
        return Response(UserSerializer(request.user).data)


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not request.user.check_password(serializer.validated_data['old_password']):
            return Response({'old_password': ['Current password is incorrect.']}, status=status.HTTP_400_BAD_REQUEST)
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save()
        log_activity(request.user, 'Auth', 'Changed Password', f'{request.user.username} changed password.')
        return Response({'detail': 'Password updated successfully.'})


class UserListView(APIView):
    """Lightweight user listing for dropdowns (e.g., library issue, direct notifications)."""
    permission_classes = [IsAdminOrFaculty]

    def get(self, request):
        role = request.query_params.get('role')
        qs = User.objects.filter(is_active=True).order_by('first_name', 'username')
        if role:
            qs = qs.filter(role=role)
        q = request.query_params.get('search')
        if q:
            qs = qs.filter(
                Q(first_name__icontains=q) | Q(last_name__icontains=q) | Q(username__icontains=q) | Q(email__icontains=q)
            )
        return Response(UserSerializer(qs[:100], many=True).data)


# ---------------------------------------------------------------------------
# Helpers for Parent / Student scoping
# ---------------------------------------------------------------------------

def get_visible_student_ids(user):
    if user.role == 'admin' or user.role == 'faculty':
        return None  # All students
    if user.role == 'student' and hasattr(user, 'student_profile'):
        return [user.student_profile.id]
    if user.role == 'parent' and hasattr(user, 'parent_profile'):
        return list(user.parent_profile.students.values_list('id', flat=True))
    return []


# ---------------------------------------------------------------------------
# Dashboard (Role-aware KPIs + Charts)
# ---------------------------------------------------------------------------

class DashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role == 'admin':
            return Response(self._admin_dashboard())
        if user.role == 'faculty':
            return Response(self._faculty_dashboard(user))
        if user.role == 'student':
            return Response(self._student_dashboard(user))
        if user.role == 'parent':
            return Response(self._parent_dashboard(user))
        return Response({})

    def _admin_dashboard(self):
        total_students = Student.objects.filter(status='active').count()
        total_faculty = Faculty.objects.filter(status='active').count()
        total_courses = Course.objects.count()
        total_departments = Department.objects.count()

        att_total = AttendanceRecord.objects.count()
        att_present = AttendanceRecord.objects.filter(status='present').count()
        att_leave = AttendanceRecord.objects.filter(status='leave').count()
        att_rate = round(((att_present + att_leave * 0.5) / att_total) * 100, 1) if att_total else 0.0

        fee_agg = FeeInvoice.objects.aggregate(total=Sum('total_amount'), paid=Sum('paid_amount'))
        total_fee = float(fee_agg['total'] or 0)
        collected_fee = float(fee_agg['paid'] or 0)
        pending_fee = max(0.0, total_fee - collected_fee)

        # Department enrollment & performance chart
        dept_stats = []
        for dept in Department.objects.all():
            s_count = Student.objects.filter(department=dept, status='active').count()
            avg_gp = ExamResult.objects.filter(student__department=dept).aggregate(avg=Avg('grade_point'))['avg']
            dept_stats.append({
                'department': dept.code,
                'name': dept.name,
                'students': s_count,
                'avg_gpa': round(float(avg_gp or 0), 2),
            })

        # Monthly attendance trend (last 6 months with data or recent 30 days grouped)
        recent_att = []
        today = timezone.localdate()
        for i in range(5, -1, -1):
            d = today - timedelta(days=i)
            day_qs = AttendanceRecord.objects.filter(date=d)
            tot = day_qs.count()
            if tot == 0:
                continue
            pres = day_qs.filter(status='present').count()
            ab = day_qs.filter(status='absent').count()
            lv = day_qs.filter(status='leave').count()
            recent_att.append({
                'date': d.strftime('%b %d'),
                'present': pres,
                'absent': ab,
                'leave': lv,
                'rate': round((pres / tot) * 100, 1),
            })
        if not recent_att:
            # Fallback to last 6 distinct dates with records
            dates = list(
                AttendanceRecord.objects.order_by('-date').values_list('date', flat=True).distinct()[:6]
            )
            for d in reversed(dates):
                day_qs = AttendanceRecord.objects.filter(date=d)
                tot = day_qs.count()
                pres = day_qs.filter(status='present').count()
                recent_att.append({
                    'date': d.strftime('%b %d'),
                    'present': pres,
                    'absent': day_qs.filter(status='absent').count(),
                    'leave': day_qs.filter(status='leave').count(),
                    'rate': round((pres / tot) * 100, 1) if tot else 0,
                })

        # Fee status breakdown
        fee_breakdown = [
            {'name': 'Collected', 'value': round(collected_fee, 2)},
            {'name': 'Pending', 'value': round(pending_fee, 2)},
        ]

        # Grade distribution
        grade_counts = ExamResult.objects.values('grade').annotate(count=Count('id')).order_by('grade')
        grade_order = ['A+', 'A', 'B+', 'B', 'C', 'D', 'F']
        gmap = {g['grade']: g['count'] for g in grade_counts}
        grade_dist = [{'grade': g, 'count': gmap.get(g, 0)} for g in grade_order if gmap.get(g, 0) > 0]

        announcements = NotificationSerializer(
            Notification.objects.filter(category='announcement')[:5], many=True
        ).data
        activities = ActivityLogSerializer(ActivityLog.objects.all()[:8], many=True).data

        # Library stats
        overdue_books = BookIssue.objects.filter(status__in=['issued', 'overdue'], due_date__lt=today).count()

        return {
            'role': 'admin',
            'cards': {
                'total_students': total_students,
                'total_faculty': total_faculty,
                'total_courses': total_courses,
                'total_departments': total_departments,
                'attendance_rate': att_rate,
                'collected_fee': round(collected_fee, 2),
                'pending_fee': round(pending_fee, 2),
                'overdue_books': overdue_books,
            },
            'department_stats': dept_stats,
            'attendance_trend': recent_att,
            'fee_breakdown': fee_breakdown,
            'grade_distribution': grade_dist,
            'announcements': announcements,
            'recent_activities': activities,
        }

    def _faculty_dashboard(self, user):
        faculty = getattr(user, 'faculty_profile', None)
        if not faculty:
            return {'role': 'faculty', 'cards': {}, 'allocations': [], 'today_schedule': [], 'announcements': []}

        allocations = SubjectAllocation.objects.filter(faculty=faculty).select_related('subject', 'semester')
        today_idx = timezone.localdate().weekday()
        today_slots = TimetableSlot.objects.filter(faculty=faculty, day_of_week=today_idx).select_related('subject', 'room', 'semester')
        assignments = Assignment.objects.filter(faculty=faculty)
        pending_grading = AssignmentSubmission.objects.filter(assignment__faculty=faculty, status__in=['submitted', 'late']).count()
        marked_today = AttendanceRecord.objects.filter(faculty=faculty, date=timezone.localdate()).count()

        announcements = NotificationSerializer(
            Notification.objects.filter(Q(target_role__in=['all', 'faculty']) | Q(recipient=user))[:5],
            many=True,
        ).data

        return {
            'role': 'faculty',
            'cards': {
                'allocated_subjects': allocations.count(),
                'today_classes': today_slots.count(),
                'active_assignments': assignments.count(),
                'pending_grading': pending_grading,
                'attendance_marked_today': marked_today,
            },
            'allocations': SubjectAllocationSerializer(allocations, many=True).data,
            'today_schedule': TimetableSlotSerializer(today_slots, many=True).data,
            'announcements': announcements,
        }

    def _student_dashboard(self, user):
        student = getattr(user, 'student_profile', None)
        if not student:
            return {'role': 'student', 'cards': {}, 'subject_attendance': [], 'recent_results': [], 'announcements': []}

        att = AttendanceRecord.objects.filter(student=student)
        total = att.count()
        present = att.filter(status='present').count()
        leave = att.filter(status='leave').count()
        att_pct = round(((present + leave * 0.5) / total) * 100, 1) if total else 0.0

        results = ExamResult.objects.filter(student=student, exam__is_published=True).select_related('exam', 'exam__subject')
        avg_gpa = round(float(results.aggregate(avg=Avg('grade_point'))['avg'] or 0), 2)

        pending_fees = FeeInvoice.objects.filter(student=student).aggregate(
            total=Sum('total_amount'), paid=Sum('paid_amount')
        )
        fee_due = max(0.0, float(pending_fees['total'] or 0) - float(pending_fees['paid'] or 0))

        upcoming_assignments = Assignment.objects.filter(
            semester=student.semester, due_date__gte=timezone.now()
        ).count()
        issued_books = BookIssue.objects.filter(borrower=user, status__in=['issued', 'overdue']).count()

        # Subject-wise attendance
        subj_att = []
        for s in Subject.objects.filter(semester=student.semester):
            s_qs = att.filter(subject=s)
            s_tot = s_qs.count()
            if s_tot:
                s_pres = s_qs.filter(status='present').count()
                s_lv = s_qs.filter(status='leave').count()
                subj_att.append({
                    'subject': s.code,
                    'name': s.name,
                    'percentage': round(((s_pres + s_lv * 0.5) / s_tot) * 100, 1),
                    'present': s_pres,
                    'total': s_tot,
                })

        announcements = NotificationSerializer(
            Notification.objects.filter(Q(target_role__in=['all', 'student']) | Q(recipient=user))[:5],
            many=True,
        ).data

        analytics = compute_student_analytics(student)

        return {
            'role': 'student',
            'cards': {
                'attendance_pct': att_pct,
                'current_gpa': avg_gpa,
                'pending_fee': round(fee_due, 2),
                'upcoming_assignments': upcoming_assignments,
                'issued_books': issued_books,
                'predicted_gpa': analytics['predicted_gpa'],
            },
            'subject_attendance': subj_att,
            'recent_results': ExamResultSerializer(results[:6], many=True).data,
            'announcements': announcements,
            'analytics': analytics,
        }

    def _parent_dashboard(self, user):
        parent = getattr(user, 'parent_profile', None)
        if not parent:
            return {'role': 'parent', 'children': [], 'announcements': []}
        children_data = []
        for st in parent.students.select_related('user', 'department', 'course', 'semester'):
            att = AttendanceRecord.objects.filter(student=st)
            tot = att.count()
            pres = att.filter(status='present').count()
            lv = att.filter(status='leave').count()
            att_pct = round(((pres + lv * 0.5) / tot) * 100, 1) if tot else 0.0
            gpa = round(float(ExamResult.objects.filter(student=st, exam__is_published=True).aggregate(avg=Avg('grade_point'))['avg'] or 0), 2)
            fee_agg = FeeInvoice.objects.filter(student=st).aggregate(total=Sum('total_amount'), paid=Sum('paid_amount'))
            due = max(0.0, float(fee_agg['total'] or 0) - float(fee_agg['paid'] or 0))
            children_data.append({
                'id': st.id,
                'name': st.user.full_name,
                'roll_number': st.roll_number,
                'department': st.department.name,
                'semester': st.semester.label,
                'attendance_pct': att_pct,
                'gpa': gpa,
                'pending_fee': round(due, 2),
            })

        announcements = NotificationSerializer(
            Notification.objects.filter(Q(target_role__in=['all', 'parent']) | Q(recipient=user))[:6],
            many=True,
        ).data

        return {
            'role': 'parent',
            'children': children_data,
            'announcements': announcements,
        }


# ---------------------------------------------------------------------------
# Academic Master ViewSets
# ---------------------------------------------------------------------------

class DepartmentViewSet(viewsets.ModelViewSet):
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer
    permission_classes = [IsAdminOrReadOnly]
    search_fields = ['code', 'name', 'head_name']
    pagination_class = None


class CourseViewSet(viewsets.ModelViewSet):
    queryset = Course.objects.select_related('department').all()
    serializer_class = CourseSerializer
    permission_classes = [IsAdminOrReadOnly]
    filterset_fields = ['department']
    search_fields = ['code', 'name']
    pagination_class = None


class SemesterViewSet(viewsets.ModelViewSet):
    queryset = Semester.objects.select_related('course').all()
    serializer_class = SemesterSerializer
    permission_classes = [IsAdminOrReadOnly]
    filterset_fields = ['course', 'is_current', 'academic_year']
    pagination_class = None


class SubjectViewSet(viewsets.ModelViewSet):
    queryset = Subject.objects.select_related('department', 'course', 'semester').all()
    serializer_class = SubjectSerializer
    permission_classes = [IsAdminOrReadOnly]
    filterset_fields = ['department', 'course', 'semester', 'subject_type']
    search_fields = ['code', 'name']


class RoomViewSet(viewsets.ModelViewSet):
    queryset = Room.objects.all()
    serializer_class = RoomSerializer
    permission_classes = [IsAdminOrReadOnly]
    filterset_fields = ['room_type', 'building']
    search_fields = ['code', 'name']
    pagination_class = None


# ---------------------------------------------------------------------------
# Student Management
# ---------------------------------------------------------------------------

class StudentViewSet(viewsets.ModelViewSet):
    queryset = Student.objects.select_related('user', 'department', 'course', 'semester').all()
    serializer_class = StudentSerializer
    filterset_fields = ['department', 'course', 'semester', 'section', 'status']
    search_fields = ['roll_number', 'admission_number', 'user__first_name', 'user__last_name', 'user__email']
    ordering_fields = ['roll_number', 'admission_date', 'user__first_name']

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdmin()]
        return [IsAuthenticated()]

    def get_queryset(self):
        qs = super().get_queryset()
        visible = get_visible_student_ids(self.request.user)
        if visible is not None:
            qs = qs.filter(id__in=visible)
        return qs

    def perform_create(self, serializer):
        student = serializer.save()
        log_activity(self.request.user, 'Students', 'Admitted Student', f'Admitted {student.user.full_name} ({student.roll_number}).')

    def perform_update(self, serializer):
        student = serializer.save()
        log_activity(self.request.user, 'Students', 'Updated Student', f'Updated record for {student.roll_number}.')

    def perform_destroy(self, instance):
        roll = instance.roll_number
        user = instance.user
        instance.delete()
        user.delete()
        log_activity(self.request.user, 'Students', 'Deleted Student', f'Removed student {roll}.')

    @action(detail=True, methods=['get'], url_path='qr-card')
    def qr_card(self, request, pk=None):
        """Return student digital ID card payload including base64 QR code PNG."""
        student = self.get_object()
        payload = f'EDUPULSE-ID|{student.roll_number}|{student.user.full_name}|{student.department.code}|{student.qr_token}'
        qr_base64 = ''
        try:
            import qrcode
            qr = qrcode.QRCode(version=1, box_size=8, border=2)
            qr.add_data(payload)
            qr.make(fit=True)
            img = qr.make_image(fill_color='#1E3A8A', back_color='white')
            buf = io.BytesIO()
            img.save(buf, format='PNG')
            qr_base64 = 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode('utf-8')
        except Exception:
            qr_base64 = ''

        return Response({
            'student': StudentSerializer(student, context={'request': request}).data,
            'qr_payload': payload,
            'qr_image': qr_base64,
        })

    @action(detail=True, methods=['get'], url_path='analytics')
    def analytics(self, request, pk=None):
        student = self.get_object()
        return Response(compute_student_analytics(student))


# ---------------------------------------------------------------------------
# Faculty Management
# ---------------------------------------------------------------------------

class FacultyViewSet(viewsets.ModelViewSet):
    queryset = Faculty.objects.select_related('user', 'department').all()
    serializer_class = FacultySerializer
    filterset_fields = ['department', 'status']
    search_fields = ['employee_id', 'user__first_name', 'user__last_name', 'user__email', 'specialization']

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdmin()]
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        faculty = serializer.save()
        log_activity(self.request.user, 'Faculty', 'Registered Faculty', f'Registered {faculty.user.full_name} ({faculty.employee_id}).')

    def perform_destroy(self, instance):
        eid = instance.employee_id
        user = instance.user
        instance.delete()
        user.delete()
        log_activity(self.request.user, 'Faculty', 'Removed Faculty', f'Removed faculty {eid}.')

    @action(detail=True, methods=['get'], url_path='schedule')
    def schedule(self, request, pk=None):
        faculty = self.get_object()
        slots = TimetableSlot.objects.filter(faculty=faculty).select_related('subject', 'room', 'semester', 'semester__course')
        allocations = SubjectAllocation.objects.filter(faculty=faculty).select_related('subject', 'semester')
        return Response({
            'faculty': FacultySerializer(faculty).data,
            'allocations': SubjectAllocationSerializer(allocations, many=True).data,
            'schedule': TimetableSlotSerializer(slots, many=True).data,
        })


class SubjectAllocationViewSet(viewsets.ModelViewSet):
    queryset = SubjectAllocation.objects.select_related('faculty__user', 'subject', 'semester').all()
    serializer_class = SubjectAllocationSerializer
    permission_classes = [IsAdminOrReadOnly]
    filterset_fields = ['faculty', 'subject', 'semester', 'section', 'academic_year']
    pagination_class = None


# ---------------------------------------------------------------------------
# Timetable Management & Auto-Generation
# ---------------------------------------------------------------------------

class TimetableSlotViewSet(viewsets.ModelViewSet):
    queryset = TimetableSlot.objects.select_related(
        'semester', 'semester__course', 'subject', 'faculty', 'faculty__user', 'room'
    ).all()
    serializer_class = TimetableSlotSerializer
    permission_classes = [IsAdminOrReadOnly]
    filterset_fields = ['semester', 'section', 'faculty', 'room', 'day_of_week', 'academic_year']
    pagination_class = None

    @action(detail=False, methods=['post'], permission_classes=[IsAdmin], url_path='auto-generate')
    def auto_generate(self, request):
        semester_id = request.data.get('semester')
        section = request.data.get('section', 'A')
        academic_year = request.data.get('academic_year', '2026-27')
        clear_existing = bool(request.data.get('clear_existing', True))
        periods_per_day = int(request.data.get('periods_per_day', 6))

        if not semester_id:
            return Response({'detail': 'Semester is required.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            semester = Semester.objects.get(id=semester_id)
        except Semester.DoesNotExist:
            return Response({'detail': 'Semester not found.'}, status=status.HTTP_404_NOT_FOUND)

        result = generate_timetable(
            semester=semester,
            section=section,
            academic_year=academic_year,
            periods_per_day=periods_per_day,
            clear_existing=clear_existing,
        )
        log_activity(
            request.user,
            'Timetable',
            'Auto-Generated Timetable',
            f'{semester.label} ({section}): {result["message"]}',
        )
        return Response(result)


# ---------------------------------------------------------------------------
# Attendance Management
# ---------------------------------------------------------------------------

class AttendanceViewSet(viewsets.ModelViewSet):
    queryset = AttendanceRecord.objects.select_related('student__user', 'subject', 'faculty__user').all()
    serializer_class = AttendanceRecordSerializer
    permission_classes = [IsAdminOrFacultyWriteElseRead]
    filterset_fields = ['student', 'subject', 'date', 'status', 'student__semester', 'student__department']
    search_fields = ['student__roll_number', 'student__user__first_name', 'student__user__last_name', 'subject__code']

    def get_queryset(self):
        qs = super().get_queryset()
        visible = get_visible_student_ids(self.request.user)
        if visible is not None:
            qs = qs.filter(student_id__in=visible)
        return qs

    @action(detail=False, methods=['post'], permission_classes=[IsAdminOrFaculty], url_path='bulk-mark')
    def bulk_mark(self, request):
        subject_id = request.data.get('subject')
        att_date = request.data.get('date') or str(timezone.localdate())
        records = request.data.get('records', [])

        if not subject_id or not records:
            return Response({'detail': 'Subject and attendance records are required.'}, status=status.HTTP_400_BAD_REQUEST)

        faculty = getattr(request.user, 'faculty_profile', None)
        saved = 0
        with transaction.atomic():
            for rec in records:
                student_id = rec.get('student')
                st_status = rec.get('status', 'present')
                remarks = rec.get('remarks', '')
                if not student_id or st_status not in ('present', 'absent', 'leave'):
                    continue
                AttendanceRecord.objects.update_or_create(
                    student_id=student_id,
                    subject_id=subject_id,
                    date=att_date,
                    defaults={'status': st_status, 'remarks': remarks, 'faculty': faculty},
                )
                saved += 1

        log_activity(request.user, 'Attendance', 'Bulk Attendance Marked', f'Marked {saved} records for {att_date}.')
        return Response({'saved_count': saved, 'date': att_date, 'message': f'Saved attendance for {saved} student(s).'})

    @action(detail=False, methods=['get'], url_path='summary')
    def summary(self, request):
        qs = self.get_queryset()
        student_id = request.query_params.get('student')
        subject_id = request.query_params.get('subject')
        month = request.query_params.get('month')  # YYYY-MM
        if student_id:
            qs = qs.filter(student_id=student_id)
        if subject_id:
            qs = qs.filter(subject_id=subject_id)
        if month and len(month) == 7:
            yr, mo = month.split('-')
            qs = qs.filter(date__year=int(yr), date__month=int(mo))

        buckets = defaultdict(lambda: {'present': 0, 'absent': 0, 'leave': 0, 'total': 0, 'student_name': '', 'roll_number': '', 'department': ''})
        for rec in qs.select_related('student__user', 'student__department'):
            b = buckets[rec.student_id]
            b['student_id'] = rec.student_id
            b['student_name'] = rec.student.user.full_name
            b['roll_number'] = rec.student.roll_number
            b['department'] = rec.student.department.code
            b[rec.status] += 1
            b['total'] += 1

        threshold = getattr(settings, 'LOW_ATTENDANCE_THRESHOLD', 75.0)
        items = []
        alerts = []
        for data in buckets.values():
            pct = round(((data['present'] + data['leave'] * 0.5) / data['total']) * 100, 1) if data['total'] else 0.0
            data['percentage'] = pct
            data['is_low'] = pct < threshold
            items.append(data)
            if data['is_low']:
                alerts.append(data)

        items.sort(key=lambda x: x['percentage'])
        return Response({
            'threshold': threshold,
            'records': items,
            'low_attendance_alerts': alerts,
        })

    @action(detail=False, methods=['post'], permission_classes=[IsAdminOrFaculty], url_path='send-low-alerts')
    def send_low_alerts(self, request):
        threshold = getattr(settings, 'LOW_ATTENDANCE_THRESHOLD', 75.0)
        sent = 0
        for st in Student.objects.filter(status='active').select_related('user'):
            qs = AttendanceRecord.objects.filter(student=st)
            tot = qs.count()
            if tot == 0:
                continue
            pres = qs.filter(status='present').count()
            lv = qs.filter(status='leave').count()
            pct = round(((pres + lv * 0.5) / tot) * 100, 1)
            if pct < threshold:
                Notification.objects.create(
                    title='Attendance Shortage Alert',
                    message=f'Dear {st.user.full_name}, your current attendance is {pct}%, which is below the required {threshold}%. Please attend upcoming classes regularly.',
                    category='attendance',
                    priority='high',
                    target_role='user',
                    recipient=st.user,
                    sender=request.user,
                    action_url='/attendance',
                )
                sent += 1
        return Response({'alerts_sent': sent, 'message': f'Sent {sent} attendance shortage notification(s).'})


# ---------------------------------------------------------------------------
# Examination & Results
# ---------------------------------------------------------------------------

class ExamViewSet(viewsets.ModelViewSet):
    queryset = Exam.objects.select_related('semester', 'semester__course', 'subject', 'room').all()
    serializer_class = ExamSerializer
    permission_classes = [IsAdminOrFacultyWriteElseRead]
    filterset_fields = ['semester', 'subject', 'exam_type', 'is_published']
    search_fields = ['title', 'subject__code', 'subject__name']

    def perform_create(self, serializer):
        exam = serializer.save()
        log_activity(self.request.user, 'Exams', 'Scheduled Exam', f'Scheduled {exam.title} ({exam.subject.code}).')


class ExamResultViewSet(viewsets.ModelViewSet):
    queryset = ExamResult.objects.select_related('exam', 'exam__subject', 'exam__semester', 'student__user').all()
    serializer_class = ExamResultSerializer
    permission_classes = [IsAdminOrFacultyWriteElseRead]
    filterset_fields = ['exam', 'student', 'exam__semester', 'exam__subject', 'grade']
    search_fields = ['student__roll_number', 'student__user__first_name', 'student__user__last_name', 'exam__subject__code']

    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user
        visible = get_visible_student_ids(user)
        if visible is not None:
            qs = qs.filter(student_id__in=visible, exam__is_published=True)
        return qs

    def perform_create(self, serializer):
        serializer.save(entered_by=self.request.user)

    @action(detail=False, methods=['post'], permission_classes=[IsAdminOrFaculty], url_path='bulk-enter')
    def bulk_enter(self, request):
        exam_id = request.data.get('exam')
        entries = request.data.get('entries', [])
        if not exam_id or not entries:
            return Response({'detail': 'Exam and marks entries are required.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            exam = Exam.objects.get(id=exam_id)
        except Exam.DoesNotExist:
            return Response({'detail': 'Exam not found.'}, status=status.HTTP_404_NOT_FOUND)

        saved = 0
        with transaction.atomic():
            for entry in entries:
                student_id = entry.get('student')
                marks = entry.get('marks_obtained')
                if student_id is None or marks is None or marks == '':
                    continue
                marks_dec = Decimal(str(marks))
                if marks_dec < 0 or marks_dec > exam.max_marks:
                    return Response(
                        {'detail': f'Marks must be between 0 and {exam.max_marks}.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                ExamResult.objects.update_or_create(
                    exam=exam,
                    student_id=student_id,
                    defaults={
                        'marks_obtained': marks_dec,
                        'remarks': entry.get('remarks', ''),
                        'entered_by': request.user,
                    },
                )
                saved += 1
        log_activity(request.user, 'Exams', 'Entered Marks', f'Entered marks for {saved} student(s) in {exam.title}.')
        return Response({'saved_count': saved, 'message': f'Saved marks for {saved} student(s).'})

    @action(detail=False, methods=['get'], url_path='result-sheet')
    def result_sheet(self, request):
        student_id = request.query_params.get('student')
        if not student_id and request.user.role == 'student' and hasattr(request.user, 'student_profile'):
            student_id = request.user.student_profile.id
        if not student_id:
            return Response({'detail': 'student parameter is required.'}, status=status.HTTP_400_BAD_REQUEST)

        visible = get_visible_student_ids(request.user)
        if visible is not None and int(student_id) not in visible:
            return Response({'detail': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)

        try:
            student = Student.objects.select_related('user', 'department', 'course', 'semester').get(id=student_id)
        except Student.DoesNotExist:
            return Response({'detail': 'Student not found.'}, status=status.HTTP_404_NOT_FOUND)

        results_qs = ExamResult.objects.filter(student=student).select_related('exam', 'exam__subject', 'exam__semester')
        if request.user.role in ('student', 'parent'):
            results_qs = results_qs.filter(exam__is_published=True)
        results = list(results_qs)

        total_credits = sum(r.exam.subject.credits for r in results)
        weighted_gp = sum(float(r.grade_point) * r.exam.subject.credits for r in results)
        gpa = round(weighted_gp / total_credits, 2) if total_credits else 0.0

        if request.query_params.get('format') == 'pdf':
            buf = generate_result_sheet_pdf(student, results, gpa)
            return FileResponse(buf, as_attachment=True, filename=f'result_sheet_{student.roll_number}.pdf')

        return Response({
            'student': StudentSerializer(student).data,
            'gpa': gpa,
            'total_credits': total_credits,
            'results': ExamResultSerializer(results, many=True).data,
        })

    @action(detail=False, methods=['get'], url_path='analytics')
    def analytics(self, request):
        qs = self.get_queryset()
        subj_stats = qs.values('exam__subject__code', 'exam__subject__name').annotate(
            avg_marks=Avg('marks_obtained'),
            avg_gp=Avg('grade_point'),
            count=Count('id'),
        ).order_by('exam__subject__code')
        grade_counts = qs.values('grade').annotate(count=Count('id'))
        grade_order = ['A+', 'A', 'B+', 'B', 'C', 'D', 'F']
        gmap = {g['grade']: g['count'] for g in grade_counts}
        return Response({
            'subject_performance': [
                {
                    'subject': s['exam__subject__code'],
                    'name': s['exam__subject__name'],
                    'avg_marks': round(float(s['avg_marks'] or 0), 1),
                    'avg_gpa': round(float(s['avg_gp'] or 0), 2),
                    'students': s['count'],
                }
                for s in subj_stats
            ],
            'grade_distribution': [{'grade': g, 'count': gmap.get(g, 0)} for g in grade_order if gmap.get(g, 0) > 0],
        })


# ---------------------------------------------------------------------------
# Fee Management
# ---------------------------------------------------------------------------

class FeeStructureViewSet(viewsets.ModelViewSet):
    queryset = FeeStructure.objects.select_related('course', 'semester').all()
    serializer_class = FeeStructureSerializer
    permission_classes = [IsAdminOrReadOnly]
    filterset_fields = ['course', 'semester', 'academic_year']

    @action(detail=True, methods=['post'], permission_classes=[IsAdmin], url_path='generate-invoices')
    def generate_invoices(self, request, pk=None):
        structure = self.get_object()
        students = Student.objects.filter(course=structure.course, semester=structure.semester, status='active')
        created = 0
        for st in students:
            if not FeeInvoice.objects.filter(student=st, fee_structure=structure).exists():
                FeeInvoice.objects.create(
                    student=st,
                    fee_structure=structure,
                    total_amount=structure.total_fee,
                    due_date=structure.due_date,
                )
                created += 1
        log_activity(request.user, 'Fees', 'Generated Invoices', f'Generated {created} invoice(s) for {structure.title}.')
        return Response({'created_count': created, 'message': f'Generated {created} invoice(s).'})


class FeeInvoiceViewSet(viewsets.ModelViewSet):
    queryset = FeeInvoice.objects.select_related(
        'student__user', 'student__department', 'fee_structure'
    ).prefetch_related('payments').all()
    serializer_class = FeeInvoiceSerializer
    filterset_fields = ['student', 'status', 'fee_structure']
    search_fields = ['invoice_number', 'student__roll_number', 'student__user__first_name', 'student__user__last_name']

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy', 'send_reminders']:
            return [IsAdmin()]
        return [IsAuthenticated()]

    def get_queryset(self):
        qs = super().get_queryset()
        visible = get_visible_student_ids(self.request.user)
        if visible is not None:
            qs = qs.filter(student_id__in=visible)
        return qs

    @action(detail=False, methods=['get'], url_path='summary')
    def summary(self, request):
        qs = self.get_queryset()
        agg = qs.aggregate(total=Sum('total_amount'), paid=Sum('paid_amount'))
        total = float(agg['total'] or 0)
        paid = float(agg['paid'] or 0)
        return Response({
            'total_billed': round(total, 2),
            'total_collected': round(paid, 2),
            'total_pending': round(max(0.0, total - paid), 2),
            'paid_count': qs.filter(status='paid').count(),
            'pending_count': qs.filter(status='pending').count(),
            'partial_count': qs.filter(status='partial').count(),
            'overdue_count': qs.filter(status='overdue').count(),
        })

    @action(detail=False, methods=['post'], permission_classes=[IsAdmin], url_path='send-reminders')
    def send_reminders(self, request):
        dues = FeeInvoice.objects.filter(status__in=['pending', 'partial', 'overdue']).select_related('student__user')
        sent = 0
        for inv in dues:
            Notification.objects.create(
                title='Fee Payment Reminder',
                message=f'Invoice {inv.invoice_number} has a pending balance of ₹{inv.balance_amount:,.2f}. Due date: {inv.due_date}.',
                category='fee',
                priority='high' if inv.status == 'overdue' else 'normal',
                target_role='user',
                recipient=inv.student.user,
                sender=request.user,
                action_url='/fees',
            )
            sent += 1
        return Response({'reminders_sent': sent, 'message': f'Sent {sent} fee reminder(s).'})


class FeePaymentViewSet(viewsets.ModelViewSet):
    queryset = FeePayment.objects.select_related('invoice__student__user', 'invoice__fee_structure', 'recorded_by').all()
    serializer_class = FeePaymentSerializer
    filterset_fields = ['invoice', 'payment_method', 'payment_date']
    search_fields = ['receipt_number', 'invoice__invoice_number', 'invoice__student__roll_number']

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdmin()]
        return [IsAuthenticated()]

    def get_queryset(self):
        qs = super().get_queryset()
        visible = get_visible_student_ids(self.request.user)
        if visible is not None:
            qs = qs.filter(invoice__student_id__in=visible)
        return qs

    @transaction.atomic
    def perform_create(self, serializer):
        payment = serializer.save(recorded_by=self.request.user)
        invoice = payment.invoice
        invoice.paid_amount = invoice.paid_amount + payment.amount
        invoice.save()
        log_activity(
            self.request.user,
            'Fees',
            'Recorded Payment',
            f'Receipt {payment.receipt_number}: ₹{payment.amount:,.2f} for {invoice.student.roll_number}.',
        )

    @action(detail=True, methods=['get'], url_path='receipt')
    def receipt(self, request, pk=None):
        payment = self.get_object()
        buf = generate_fee_receipt_pdf(payment)
        return FileResponse(buf, as_attachment=True, filename=f'receipt_{payment.receipt_number}.pdf')


# ---------------------------------------------------------------------------
# Assignment Management
# ---------------------------------------------------------------------------

class AssignmentViewSet(viewsets.ModelViewSet):
    queryset = Assignment.objects.select_related('subject', 'faculty__user', 'semester').prefetch_related('submissions').all()
    serializer_class = AssignmentSerializer
    permission_classes = [IsAdminOrFacultyWriteElseRead]
    filterset_fields = ['subject', 'semester', 'section', 'faculty']
    search_fields = ['title', 'description', 'subject__code']

    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user
        if user.role == 'student' and hasattr(user, 'student_profile'):
            qs = qs.filter(semester=user.student_profile.semester)
        elif user.role == 'parent' and hasattr(user, 'parent_profile'):
            sem_ids = user.parent_profile.students.values_list('semester_id', flat=True)
            qs = qs.filter(semester_id__in=sem_ids)
        return qs

    def perform_create(self, serializer):
        faculty = getattr(self.request.user, 'faculty_profile', None)
        if not faculty:
            faculty = Faculty.objects.first()
        assignment = serializer.save(faculty=faculty)
        log_activity(self.request.user, 'Assignments', 'Created Assignment', f'Created "{assignment.title}" ({assignment.subject.code}).')
        Notification.objects.create(
            title=f'New Assignment: {assignment.title}',
            message=f'Due {assignment.due_date.strftime("%Y-%m-%d %H:%M")} for {assignment.subject.name}.',
            category='assignment',
            priority='normal',
            target_role='student',
            sender=self.request.user,
            action_url='/assignments',
        )

    @action(detail=True, methods=['post'], url_path='submit')
    def submit(self, request, pk=None):
        assignment = self.get_object()
        if request.user.role != 'student' or not hasattr(request.user, 'student_profile'):
            return Response({'detail': 'Only students can submit assignments.'}, status=status.HTTP_403_FORBIDDEN)
        student = request.user.student_profile
        sub_status = 'late' if timezone.now() > assignment.due_date else 'submitted'
        submission, created = AssignmentSubmission.objects.update_or_create(
            assignment=assignment,
            student=student,
            defaults={
                'submission_text': request.data.get('submission_text', ''),
                'submission_file': request.FILES.get('submission_file'),
                'status': sub_status,
            },
        )
        return Response(
            AssignmentSubmissionSerializer(submission, context={'request': request}).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @action(detail=True, methods=['get'], url_path='submissions')
    def submissions(self, request, pk=None):
        assignment = self.get_object()
        qs = assignment.submissions.select_related('student__user', 'graded_by')
        if request.user.role == 'student' and hasattr(request.user, 'student_profile'):
            qs = qs.filter(student=request.user.student_profile)
        return Response(AssignmentSubmissionSerializer(qs, many=True, context={'request': request}).data)


class AssignmentSubmissionViewSet(viewsets.ModelViewSet):
    queryset = AssignmentSubmission.objects.select_related('assignment', 'student__user', 'graded_by').all()
    serializer_class = AssignmentSubmissionSerializer
    filterset_fields = ['assignment', 'student', 'status']

    @action(detail=True, methods=['post'], permission_classes=[IsAdminOrFaculty], url_path='grade')
    def grade(self, request, pk=None):
        submission = self.get_object()
        marks = request.data.get('marks_awarded')
        feedback = request.data.get('feedback', '')
        if marks is None or marks == '':
            return Response({'detail': 'marks_awarded is required.'}, status=status.HTTP_400_BAD_REQUEST)
        marks_dec = Decimal(str(marks))
        if marks_dec < 0 or marks_dec > submission.assignment.max_marks:
            return Response(
                {'detail': f'Marks must be between 0 and {submission.assignment.max_marks}.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        submission.marks_awarded = marks_dec
        submission.feedback = feedback
        submission.status = 'graded'
        submission.graded_by = request.user
        submission.graded_at = timezone.now()
        submission.save()
        return Response(AssignmentSubmissionSerializer(submission, context={'request': request}).data)


# ---------------------------------------------------------------------------
# Library Management
# ---------------------------------------------------------------------------

class BookViewSet(viewsets.ModelViewSet):
    queryset = Book.objects.all()
    serializer_class = BookSerializer
    permission_classes = [IsAdminOrReadOnly]
    filterset_fields = ['category']
    search_fields = ['isbn', 'title', 'author', 'publisher', 'category']


class BookIssueViewSet(viewsets.ModelViewSet):
    queryset = BookIssue.objects.select_related('book', 'borrower', 'issued_by').all()
    serializer_class = BookIssueSerializer
    filterset_fields = ['status', 'book', 'borrower']
    search_fields = ['book__title', 'book__isbn', 'borrower__first_name', 'borrower__last_name', 'borrower__username']

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy', 'return_book']:
            return [IsAdmin()]
        return [IsAuthenticated()]

    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user
        if user.role in ('student', 'faculty', 'parent'):
            qs = qs.filter(borrower=user)
        return qs

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        book = serializer.validated_data['book']
        if book.available_copies <= 0:
            return Response({'detail': 'No copies of this book are currently available.'}, status=status.HTTP_400_BAD_REQUEST)
        due_date = serializer.validated_data.get('due_date') or (
            timezone.localdate() + timedelta(days=getattr(settings, 'LIBRARY_LOAN_DAYS', 14))
        )
        issue = serializer.save(issued_by=request.user, due_date=due_date, status='issued')
        book.available_copies -= 1
        book.save(update_fields=['available_copies'])
        log_activity(request.user, 'Library', 'Issued Book', f'Issued "{book.title}" to {issue.borrower.full_name}.')
        return Response(self.get_serializer(issue).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], permission_classes=[IsAdmin], url_path='return')
    @transaction.atomic
    def return_book(self, request, pk=None):
        issue = self.get_object()
        if issue.status == 'returned':
            return Response({'detail': 'This book has already been returned.'}, status=status.HTTP_400_BAD_REQUEST)
        today = timezone.localdate()
        overdue_days = max(0, (today - issue.due_date).days)
        fine_rate = Decimal(str(getattr(settings, 'LIBRARY_FINE_PER_DAY', 5.0)))
        issue.return_date = today
        issue.fine_amount = fine_rate * overdue_days
        issue.status = 'returned'
        issue.save()
        issue.book.available_copies = min(issue.book.total_copies, issue.book.available_copies + 1)
        issue.book.save(update_fields=['available_copies'])
        log_activity(request.user, 'Library', 'Returned Book', f'Returned "{issue.book.title}" (Fine: ₹{issue.fine_amount}).')
        return Response(self.get_serializer(issue).data)


# ---------------------------------------------------------------------------
# Parent Portal
# ---------------------------------------------------------------------------

class ParentPortalView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role == 'parent' and hasattr(user, 'parent_profile'):
            students = list(user.parent_profile.students.select_related('user', 'department', 'course', 'semester'))
        elif user.role == 'admin':
            students = list(Student.objects.select_related('user', 'department', 'course', 'semester')[:20])
        else:
            return Response({'detail': 'Parent portal is accessible to Parent and Admin accounts.'}, status=status.HTTP_403_FORBIDDEN)

        children = []
        for st in students:
            att_qs = AttendanceRecord.objects.filter(student=st)
            tot = att_qs.count()
            pres = att_qs.filter(status='present').count()
            lv = att_qs.filter(status='leave').count()
            ab = att_qs.filter(status='absent').count()
            att_pct = round(((pres + lv * 0.5) / tot) * 100, 1) if tot else 0.0

            results = list(
                ExamResult.objects.filter(student=st, exam__is_published=True)
                .select_related('exam', 'exam__subject', 'exam__semester')
            )
            gpa = round(sum(float(r.grade_point) for r in results) / len(results), 2) if results else 0.0

            invoices = list(FeeInvoice.objects.filter(student=st).select_related('fee_structure'))
            total_fee = sum(float(i.total_amount) for i in invoices)
            paid_fee = sum(float(i.paid_amount) for i in invoices)

            children.append({
                'student': StudentSerializer(st).data,
                'attendance': {
                    'total': tot,
                    'present': pres,
                    'absent': ab,
                    'leave': lv,
                    'percentage': att_pct,
                },
                'academics': {
                    'gpa': gpa,
                    'results': ExamResultSerializer(results, many=True).data,
                },
                'fees': {
                    'total_billed': round(total_fee, 2),
                    'total_paid': round(paid_fee, 2),
                    'pending_balance': round(max(0.0, total_fee - paid_fee), 2),
                    'invoices': FeeInvoiceSerializer(invoices, many=True).data,
                },
                'analytics': compute_student_analytics(st),
            })

        announcements = NotificationSerializer(
            Notification.objects.filter(Q(target_role__in=['all', 'parent']) | Q(recipient=user))[:10],
            many=True,
            context={'request': request},
        ).data

        return Response({'children': children, 'announcements': announcements})


# ---------------------------------------------------------------------------
# Notifications
# ---------------------------------------------------------------------------

class NotificationViewSet(viewsets.ModelViewSet):
    queryset = Notification.objects.select_related('sender', 'recipient').all()
    serializer_class = NotificationSerializer
    filterset_fields = ['category', 'priority', 'target_role']
    search_fields = ['title', 'message']

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdminOrFaculty()]
        return [IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if user.role == 'admin':
            return super().get_queryset()
        return super().get_queryset().filter(
            Q(target_role='all') | Q(target_role=user.role) | Q(recipient=user) | Q(sender=user)
        )

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        if self.request.user.is_authenticated:
            ctx['read_ids'] = set(
                NotificationRead.objects.filter(user=self.request.user).values_list('notification_id', flat=True)
            )
        return ctx

    def perform_create(self, serializer):
        notif = serializer.save(sender=self.request.user)
        log_activity(self.request.user, 'Notifications', 'Sent Notification', f'[{notif.category}] {notif.title}')

    @action(detail=True, methods=['post'], url_path='mark-read')
    def mark_read(self, request, pk=None):
        notif = self.get_object()
        NotificationRead.objects.get_or_create(notification=notif, user=request.user)
        return Response({'status': 'read'})

    @action(detail=False, methods=['post'], url_path='mark-all-read')
    def mark_all_read(self, request):
        ids = self.get_queryset().values_list('id', flat=True)
        existing = set(NotificationRead.objects.filter(user=request.user, notification_id__in=ids).values_list('notification_id', flat=True))
        to_create = [NotificationRead(notification_id=nid, user=request.user) for nid in ids if nid not in existing]
        NotificationRead.objects.bulk_create(to_create)
        return Response({'marked_count': len(to_create)})

    @action(detail=False, methods=['get'], url_path='unread-count')
    def unread_count(self, request):
        ids = list(self.get_queryset().values_list('id', flat=True))
        read_count = NotificationRead.objects.filter(user=request.user, notification_id__in=ids).count()
        return Response({'unread_count': max(0, len(ids) - read_count)})


# ---------------------------------------------------------------------------
# Smart Analytics
# ---------------------------------------------------------------------------

class SmartAnalyticsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        qs = Student.objects.filter(status='active').select_related('user', 'department', 'course', 'semester')
        visible = get_visible_student_ids(user)
        if visible is not None:
            qs = qs.filter(id__in=visible)

        dept = request.query_params.get('department')
        if dept:
            qs = qs.filter(department_id=dept)
        semester = request.query_params.get('semester')
        if semester:
            qs = qs.filter(semester_id=semester)

        return Response(get_smart_analytics_overview(qs))
