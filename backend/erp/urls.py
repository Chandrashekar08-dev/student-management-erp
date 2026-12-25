"""URL routing for ERP REST API."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    AssignmentSubmissionViewSet, AssignmentViewSet, AttendanceViewSet, BookIssueViewSet,
    BookViewSet, ChangePasswordView, CourseViewSet, CustomTokenObtainPairView, DashboardView,
    DepartmentViewSet, ExamResultViewSet, ExamViewSet, FacultyViewSet, FeeInvoiceViewSet,
    FeePaymentViewSet, FeeStructureViewSet, MeView, NotificationViewSet, ParentPortalView,
    RoomViewSet, SemesterViewSet, SmartAnalyticsView, StudentViewSet,
    SubjectAllocationViewSet, SubjectViewSet, TimetableSlotViewSet, UserListView,
)

router = DefaultRouter()
router.register(r'departments', DepartmentViewSet, basename='department')
router.register(r'courses', CourseViewSet, basename='course')
router.register(r'semesters', SemesterViewSet, basename='semester')
router.register(r'subjects', SubjectViewSet, basename='subject')
router.register(r'rooms', RoomViewSet, basename='room')
router.register(r'students', StudentViewSet, basename='student')
router.register(r'faculty', FacultyViewSet, basename='faculty')
router.register(r'allocations', SubjectAllocationViewSet, basename='allocation')
router.register(r'timetable', TimetableSlotViewSet, basename='timetable')
router.register(r'attendance', AttendanceViewSet, basename='attendance')
router.register(r'exams', ExamViewSet, basename='exam')
router.register(r'results', ExamResultViewSet, basename='result')
router.register(r'fee-structures', FeeStructureViewSet, basename='fee-structure')
router.register(r'fee-invoices', FeeInvoiceViewSet, basename='fee-invoice')
router.register(r'fee-payments', FeePaymentViewSet, basename='fee-payment')
router.register(r'assignments', AssignmentViewSet, basename='assignment')
router.register(r'submissions', AssignmentSubmissionViewSet, basename='submission')
router.register(r'books', BookViewSet, basename='book')
router.register(r'book-issues', BookIssueViewSet, basename='book-issue')
router.register(r'notifications', NotificationViewSet, basename='notification')

urlpatterns = [
    # Authentication
    path('auth/login/', CustomTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('auth/me/', MeView.as_view(), name='auth_me'),
    path('auth/change-password/', ChangePasswordView.as_view(), name='change_password'),
    path('users/', UserListView.as_view(), name='user_list'),
    # Dashboards & Portals
    path('dashboard/', DashboardView.as_view(), name='dashboard'),
    path('parent-portal/', ParentPortalView.as_view(), name='parent_portal'),
    path('smart-analytics/', SmartAnalyticsView.as_view(), name='smart_analytics'),
    # Router endpoints
    path('', include(router.urls)),
]
