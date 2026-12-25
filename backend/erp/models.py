"""Database models for ERP-Based Integrated Student Management System."""
import uuid
from decimal import Decimal

from django.contrib.auth.models import AbstractUser
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone


class User(AbstractUser):
    ROLE_ADMIN = 'admin'
    ROLE_FACULTY = 'faculty'
    ROLE_STUDENT = 'student'
    ROLE_PARENT = 'parent'

    ROLE_CHOICES = [
        (ROLE_ADMIN, 'Admin'),
        (ROLE_FACULTY, 'Faculty'),
        (ROLE_STUDENT, 'Student'),
        (ROLE_PARENT, 'Parent'),
    ]

    GENDER_CHOICES = [
        ('male', 'Male'),
        ('female', 'Female'),
        ('other', 'Other'),
    ]

    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default=ROLE_STUDENT, db_index=True)
    phone = models.CharField(max_length=20, blank=True, default='')
    avatar = models.ImageField(upload_to='avatars/', blank=True, null=True)
    address = models.TextField(blank=True, default='')
    date_of_birth = models.DateField(blank=True, null=True)
    gender = models.CharField(max_length=10, choices=GENDER_CHOICES, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def full_name(self):
        name = f'{self.first_name} {self.last_name}'.strip()
        return name or self.username

    def __str__(self):
        return f'{self.full_name} ({self.role})'


class Department(models.Model):
    code = models.CharField(max_length=20, unique=True)
    name = models.CharField(max_length=120, unique=True)
    description = models.TextField(blank=True, default='')
    head_name = models.CharField(max_length=120, blank=True, default='')
    established_year = models.PositiveIntegerField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return f'{self.code} - {self.name}'


class Course(models.Model):
    department = models.ForeignKey(Department, on_delete=models.CASCADE, related_name='courses')
    code = models.CharField(max_length=20, unique=True)
    name = models.CharField(max_length=150)
    duration_years = models.PositiveSmallIntegerField(default=4)
    total_semesters = models.PositiveSmallIntegerField(default=8)
    description = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['code']

    def __str__(self):
        return f'{self.code} - {self.name}'


class Semester(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='semesters')
    number = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(12)])
    label = models.CharField(max_length=60)
    academic_year = models.CharField(max_length=20, default='2026-27')
    start_date = models.DateField(blank=True, null=True)
    end_date = models.DateField(blank=True, null=True)
    is_current = models.BooleanField(default=False)

    class Meta:
        ordering = ['course', 'number']
        unique_together = ('course', 'number', 'academic_year')

    def __str__(self):
        return f'{self.course.code} - {self.label} ({self.academic_year})'


class Subject(models.Model):
    TYPE_CHOICES = [
        ('theory', 'Theory'),
        ('lab', 'Laboratory'),
        ('elective', 'Elective'),
    ]

    department = models.ForeignKey(Department, on_delete=models.CASCADE, related_name='subjects')
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='subjects')
    semester = models.ForeignKey(Semester, on_delete=models.CASCADE, related_name='subjects')
    code = models.CharField(max_length=20, unique=True)
    name = models.CharField(max_length=150)
    credits = models.PositiveSmallIntegerField(default=3, validators=[MinValueValidator(1), MaxValueValidator(10)])
    subject_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default='theory')
    weekly_hours = models.PositiveSmallIntegerField(default=3, validators=[MinValueValidator(1), MaxValueValidator(10)])
    description = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['code']

    def __str__(self):
        return f'{self.code} - {self.name}'


class Room(models.Model):
    ROOM_TYPES = [
        ('classroom', 'Classroom'),
        ('lab', 'Laboratory'),
        ('seminar', 'Seminar Hall'),
    ]

    code = models.CharField(max_length=20, unique=True)
    name = models.CharField(max_length=100)
    building = models.CharField(max_length=80, default='Main Block')
    capacity = models.PositiveIntegerField(default=60)
    room_type = models.CharField(max_length=20, choices=ROOM_TYPES, default='classroom')

    class Meta:
        ordering = ['code']

    def __str__(self):
        return f'{self.code} ({self.name})'


class Faculty(models.Model):
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('on_leave', 'On Leave'),
        ('inactive', 'Inactive'),
    ]

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='faculty_profile')
    employee_id = models.CharField(max_length=30, unique=True)
    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name='faculty_members')
    designation = models.CharField(max_length=100, default='Assistant Professor')
    qualification = models.CharField(max_length=150, blank=True, default='')
    specialization = models.CharField(max_length=150, blank=True, default='')
    joining_date = models.DateField(default=timezone.localdate)
    office_room = models.CharField(max_length=40, blank=True, default='')
    photo = models.ImageField(upload_to='faculty_photos/', blank=True, null=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active')

    class Meta:
        verbose_name_plural = 'Faculty'
        ordering = ['employee_id']

    def __str__(self):
        return f'{self.employee_id} - {self.user.full_name}'


class Student(models.Model):
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('graduated', 'Graduated'),
        ('suspended', 'Suspended'),
        ('on_leave', 'On Leave'),
    ]

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='student_profile')
    roll_number = models.CharField(max_length=30, unique=True)
    admission_number = models.CharField(max_length=30, unique=True)
    admission_date = models.DateField(default=timezone.localdate)
    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name='students')
    course = models.ForeignKey(Course, on_delete=models.PROTECT, related_name='students')
    semester = models.ForeignKey(Semester, on_delete=models.PROTECT, related_name='students')
    section = models.CharField(max_length=10, default='A')
    batch_year = models.CharField(max_length=15, default='2024-28')
    guardian_name = models.CharField(max_length=120, blank=True, default='')
    guardian_phone = models.CharField(max_length=20, blank=True, default='')
    blood_group = models.CharField(max_length=10, blank=True, default='')
    emergency_contact = models.CharField(max_length=20, blank=True, default='')
    photo = models.ImageField(upload_to='student_photos/', blank=True, null=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active')
    qr_token = models.CharField(max_length=64, unique=True, default=uuid.uuid4, editable=False)

    class Meta:
        ordering = ['roll_number']

    def save(self, *args, **kwargs):
        if not self.qr_token:
            self.qr_token = uuid.uuid4().hex
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.roll_number} - {self.user.full_name}'


class ParentProfile(models.Model):
    RELATIONSHIP_CHOICES = [
        ('father', 'Father'),
        ('mother', 'Mother'),
        ('guardian', 'Guardian'),
    ]

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='parent_profile')
    occupation = models.CharField(max_length=120, blank=True, default='')
    relationship = models.CharField(max_length=20, choices=RELATIONSHIP_CHOICES, default='guardian')
    students = models.ManyToManyField(Student, related_name='parents', blank=True)

    def __str__(self):
        return f'{self.user.full_name} ({self.relationship})'


class SubjectAllocation(models.Model):
    faculty = models.ForeignKey(Faculty, on_delete=models.CASCADE, related_name='allocations')
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name='allocations')
    semester = models.ForeignKey(Semester, on_delete=models.CASCADE, related_name='allocations')
    section = models.CharField(max_length=10, default='A')
    academic_year = models.CharField(max_length=20, default='2026-27')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('subject', 'semester', 'section', 'academic_year')
        ordering = ['academic_year', 'semester', 'subject']

    def __str__(self):
        return f'{self.faculty.employee_id} -> {self.subject.code} ({self.section})'


class TimetableSlot(models.Model):
    DAYS = [
        (0, 'Monday'),
        (1, 'Tuesday'),
        (2, 'Wednesday'),
        (3, 'Thursday'),
        (4, 'Friday'),
        (5, 'Saturday'),
    ]

    semester = models.ForeignKey(Semester, on_delete=models.CASCADE, related_name='timetable_slots')
    section = models.CharField(max_length=10, default='A')
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name='timetable_slots')
    faculty = models.ForeignKey(Faculty, on_delete=models.CASCADE, related_name='timetable_slots')
    room = models.ForeignKey(Room, on_delete=models.PROTECT, related_name='timetable_slots')
    day_of_week = models.PositiveSmallIntegerField(choices=DAYS)
    period_number = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(8)])
    start_time = models.TimeField()
    end_time = models.TimeField()
    academic_year = models.CharField(max_length=20, default='2026-27')

    class Meta:
        ordering = ['day_of_week', 'period_number']
        unique_together = [
            ('semester', 'section', 'day_of_week', 'period_number', 'academic_year'),
            ('faculty', 'day_of_week', 'period_number', 'academic_year'),
            ('room', 'day_of_week', 'period_number', 'academic_year'),
        ]

    def __str__(self):
        return f'{self.get_day_of_week_display()} P{self.period_number}: {self.subject.code} ({self.room.code})'


class AttendanceRecord(models.Model):
    STATUS_CHOICES = [
        ('present', 'Present'),
        ('absent', 'Absent'),
        ('leave', 'Leave'),
    ]

    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='attendance_records')
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name='attendance_records')
    faculty = models.ForeignKey(Faculty, on_delete=models.SET_NULL, null=True, blank=True, related_name='marked_attendance')
    date = models.DateField(db_index=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='present')
    remarks = models.CharField(max_length=200, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('student', 'subject', 'date')
        ordering = ['-date', 'student__roll_number']

    def __str__(self):
        return f'{self.student.roll_number} - {self.subject.code} ({self.date}): {self.status}'


def calculate_grade(marks, max_marks=100):
    """Return (letter_grade, grade_point_on_10_scale) for a given score."""
    if max_marks <= 0:
        return 'F', Decimal('0.00')
    pct = (float(marks) / float(max_marks)) * 100.0
    if pct >= 90:
        return 'A+', Decimal('10.00')
    if pct >= 80:
        return 'A', Decimal('9.00')
    if pct >= 70:
        return 'B+', Decimal('8.00')
    if pct >= 60:
        return 'B', Decimal('7.00')
    if pct >= 50:
        return 'C', Decimal('6.00')
    if pct >= 40:
        return 'D', Decimal('5.00')
    return 'F', Decimal('0.00')


class Exam(models.Model):
    EXAM_TYPES = [
        ('midterm', 'Mid-Term'),
        ('final', 'Final'),
        ('quiz', 'Quiz'),
        ('practical', 'Practical'),
    ]

    title = models.CharField(max_length=150)
    exam_type = models.CharField(max_length=20, choices=EXAM_TYPES, default='midterm')
    semester = models.ForeignKey(Semester, on_delete=models.CASCADE, related_name='exams')
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name='exams')
    exam_date = models.DateField()
    start_time = models.TimeField()
    duration_minutes = models.PositiveIntegerField(default=120)
    room = models.ForeignKey(Room, on_delete=models.SET_NULL, null=True, blank=True, related_name='exams')
    max_marks = models.DecimalField(max_digits=6, decimal_places=2, default=Decimal('100.00'))
    pass_marks = models.DecimalField(max_digits=6, decimal_places=2, default=Decimal('40.00'))
    instructions = models.TextField(blank=True, default='')
    is_published = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-exam_date', 'start_time']

    def __str__(self):
        return f'{self.title} - {self.subject.code}'


class ExamResult(models.Model):
    exam = models.ForeignKey(Exam, on_delete=models.CASCADE, related_name='results')
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='exam_results')
    marks_obtained = models.DecimalField(max_digits=6, decimal_places=2, validators=[MinValueValidator(0)])
    grade = models.CharField(max_length=5, blank=True, default='')
    grade_point = models.DecimalField(max_digits=4, decimal_places=2, default=Decimal('0.00'))
    remarks = models.CharField(max_length=200, blank=True, default='')
    entered_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='entered_results')
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('exam', 'student')
        ordering = ['-exam__exam_date', 'student__roll_number']

    def save(self, *args, **kwargs):
        grade, gp = calculate_grade(self.marks_obtained, self.exam.max_marks)
        self.grade = grade
        self.grade_point = gp
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.student.roll_number} - {self.exam.title}: {self.marks_obtained}'


class FeeStructure(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='fee_structures')
    semester = models.ForeignKey(Semester, on_delete=models.CASCADE, related_name='fee_structures')
    title = models.CharField(max_length=150)
    tuition_fee = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    lab_fee = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    library_fee = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    exam_fee = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    misc_fee = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    due_date = models.DateField()
    academic_year = models.CharField(max_length=20, default='2026-27')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-due_date', 'course__code']

    @property
    def total_fee(self):
        return (
            self.tuition_fee
            + self.lab_fee
            + self.library_fee
            + self.exam_fee
            + self.misc_fee
        )

    def __str__(self):
        return f'{self.title} - {self.course.code}'


class FeeInvoice(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('partial', 'Partial'),
        ('paid', 'Paid'),
        ('overdue', 'Overdue'),
    ]

    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='fee_invoices')
    fee_structure = models.ForeignKey(FeeStructure, on_delete=models.PROTECT, related_name='invoices')
    invoice_number = models.CharField(max_length=40, unique=True)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    paid_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    due_date = models.DateField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    notes = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    @property
    def balance_amount(self):
        return max(Decimal('0.00'), self.total_amount - self.paid_amount)

    def update_status(self):
        if self.paid_amount >= self.total_amount and self.total_amount > 0:
            self.status = 'paid'
        elif self.paid_amount > 0:
            self.status = 'overdue' if self.due_date < timezone.localdate() else 'partial'
        else:
            self.status = 'overdue' if self.due_date < timezone.localdate() else 'pending'

    def save(self, *args, **kwargs):
        if not self.invoice_number:
            self.invoice_number = f'INV-{timezone.now().strftime("%Y%m")}-{uuid.uuid4().hex[:6].upper()}'
        self.update_status()
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.invoice_number} - {self.student.roll_number}'


class FeePayment(models.Model):
    METHODS = [
        ('cash', 'Cash'),
        ('card', 'Card'),
        ('upi', 'UPI'),
        ('bank_transfer', 'Bank Transfer'),
        ('online', 'Online Portal'),
    ]

    invoice = models.ForeignKey(FeeInvoice, on_delete=models.CASCADE, related_name='payments')
    receipt_number = models.CharField(max_length=40, unique=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal('0.01'))])
    payment_date = models.DateField(default=timezone.localdate)
    payment_method = models.CharField(max_length=20, choices=METHODS, default='upi')
    transaction_ref = models.CharField(max_length=100, blank=True, default='')
    recorded_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='recorded_payments')
    notes = models.CharField(max_length=255, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-payment_date', '-created_at']

    def save(self, *args, **kwargs):
        if not self.receipt_number:
            self.receipt_number = f'RCP-{timezone.now().strftime("%Y%m")}-{uuid.uuid4().hex[:6].upper()}'
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.receipt_number} - {self.amount}'


class Assignment(models.Model):
    title = models.CharField(max_length=180)
    description = models.TextField()
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name='assignments')
    faculty = models.ForeignKey(Faculty, on_delete=models.CASCADE, related_name='created_assignments')
    semester = models.ForeignKey(Semester, on_delete=models.CASCADE, related_name='assignments')
    section = models.CharField(max_length=10, default='A')
    due_date = models.DateTimeField()
    max_marks = models.DecimalField(max_digits=6, decimal_places=2, default=Decimal('20.00'))
    attachment = models.FileField(upload_to='assignments/', blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.title} ({self.subject.code})'


class AssignmentSubmission(models.Model):
    STATUS_CHOICES = [
        ('submitted', 'Submitted'),
        ('late', 'Late Submission'),
        ('graded', 'Graded'),
    ]

    assignment = models.ForeignKey(Assignment, on_delete=models.CASCADE, related_name='submissions')
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='assignment_submissions')
    submission_file = models.FileField(upload_to='submissions/', blank=True, null=True)
    submission_text = models.TextField(blank=True, default='')
    submitted_at = models.DateTimeField(auto_now_add=True)
    marks_awarded = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    feedback = models.TextField(blank=True, default='')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='submitted')
    graded_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='graded_submissions')
    graded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = ('assignment', 'student')
        ordering = ['-submitted_at']

    def __str__(self):
        return f'{self.assignment.title} - {self.student.roll_number}'


class Book(models.Model):
    isbn = models.CharField(max_length=30, unique=True)
    title = models.CharField(max_length=200)
    author = models.CharField(max_length=160)
    publisher = models.CharField(max_length=140, blank=True, default='')
    category = models.CharField(max_length=80, default='General')
    edition = models.CharField(max_length=40, blank=True, default='')
    publication_year = models.PositiveIntegerField(blank=True, null=True)
    shelf_location = models.CharField(max_length=50, blank=True, default='')
    total_copies = models.PositiveIntegerField(default=1)
    available_copies = models.PositiveIntegerField(default=1)
    description = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['title']

    def __str__(self):
        return f'{self.title} ({self.isbn})'


class BookIssue(models.Model):
    STATUS_CHOICES = [
        ('issued', 'Issued'),
        ('returned', 'Returned'),
        ('overdue', 'Overdue'),
    ]

    book = models.ForeignKey(Book, on_delete=models.PROTECT, related_name='issues')
    borrower = models.ForeignKey(User, on_delete=models.CASCADE, related_name='book_issues')
    issued_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='issued_books')
    issue_date = models.DateField(default=timezone.localdate)
    due_date = models.DateField()
    return_date = models.DateField(null=True, blank=True)
    fine_amount = models.DecimalField(max_digits=8, decimal_places=2, default=Decimal('0.00'))
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='issued')
    notes = models.CharField(max_length=255, blank=True, default='')

    class Meta:
        ordering = ['-issue_date', '-id']

    @property
    def is_overdue(self):
        if self.status == 'returned':
            return False
        return self.due_date < timezone.localdate()

    def __str__(self):
        return f'{self.book.title} -> {self.borrower.full_name}'


class Notification(models.Model):
    CATEGORIES = [
        ('exam', 'Exam Reminder'),
        ('attendance', 'Attendance Alert'),
        ('assignment', 'Assignment Deadline'),
        ('fee', 'Fee Reminder'),
        ('library', 'Library Alert'),
        ('announcement', 'College Announcement'),
        ('general', 'General'),
    ]

    PRIORITIES = [
        ('low', 'Low'),
        ('normal', 'Normal'),
        ('high', 'High'),
        ('urgent', 'Urgent'),
    ]

    TARGET_ROLES = [
        ('all', 'All Users'),
        ('admin', 'Admins'),
        ('faculty', 'Faculty'),
        ('student', 'Students'),
        ('parent', 'Parents'),
        ('user', 'Specific User'),
    ]

    title = models.CharField(max_length=180)
    message = models.TextField()
    category = models.CharField(max_length=20, choices=CATEGORIES, default='announcement')
    priority = models.CharField(max_length=15, choices=PRIORITIES, default='normal')
    target_role = models.CharField(max_length=15, choices=TARGET_ROLES, default='all')
    recipient = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True, related_name='direct_notifications')
    sender = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='sent_notifications')
    action_url = models.CharField(max_length=150, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'[{self.category}] {self.title}'


class NotificationRead(models.Model):
    notification = models.ForeignKey(Notification, on_delete=models.CASCADE, related_name='reads')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notification_reads')
    read_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('notification', 'user')


class ActivityLog(models.Model):
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='activity_logs')
    action = models.CharField(max_length=80)
    module = models.CharField(max_length=60)
    description = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.module}: {self.action}'
