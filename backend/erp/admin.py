from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import (
    ActivityLog, Assignment, AssignmentSubmission, AttendanceRecord, Book, BookIssue,
    Course, Department, Exam, ExamResult, Faculty, FeeInvoice, FeePayment, FeeStructure,
    Notification, NotificationRead, ParentProfile, Room, Semester, Student, Subject,
    SubjectAllocation, TimetableSlot, User,
)


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ('username', 'email', 'first_name', 'last_name', 'role', 'is_active')
    list_filter = ('role', 'is_active')
    fieldsets = BaseUserAdmin.fieldsets + (
        ('ERP Profile', {'fields': ('role', 'phone', 'avatar', 'address', 'date_of_birth', 'gender')}),
    )


admin.site.register([
    Department, Course, Semester, Subject, Room, Faculty, Student, ParentProfile,
    SubjectAllocation, TimetableSlot, AttendanceRecord, Exam, ExamResult,
    FeeStructure, FeeInvoice, FeePayment, Assignment, AssignmentSubmission,
    Book, BookIssue, Notification, NotificationRead, ActivityLog,
])
