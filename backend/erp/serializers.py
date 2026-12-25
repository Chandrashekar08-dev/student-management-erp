"""DRF Serializers for all ERP modules."""
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from .models import (
    ActivityLog, Assignment, AssignmentSubmission, AttendanceRecord, Book, BookIssue,
    Course, Department, Exam, ExamResult, Faculty, FeeInvoice, FeePayment, FeeStructure,
    Notification, ParentProfile, Room, Semester, Student, Subject, SubjectAllocation,
    TimetableSlot,
)

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.ReadOnlyField()

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'first_name', 'last_name', 'full_name',
            'role', 'phone', 'avatar', 'address', 'date_of_birth', 'gender', 'is_active',
        ]
        read_only_fields = ['id', 'role']


class ProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['first_name', 'last_name', 'email', 'phone', 'address', 'date_of_birth', 'gender', 'avatar']


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, min_length=6)


class DepartmentSerializer(serializers.ModelSerializer):
    student_count = serializers.IntegerField(source='students.count', read_only=True)
    faculty_count = serializers.IntegerField(source='faculty_members.count', read_only=True)
    course_count = serializers.IntegerField(source='courses.count', read_only=True)

    class Meta:
        model = Department
        fields = '__all__'


class CourseSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)
    department_code = serializers.CharField(source='department.code', read_only=True)
    student_count = serializers.IntegerField(source='students.count', read_only=True)

    class Meta:
        model = Course
        fields = '__all__'


class SemesterSerializer(serializers.ModelSerializer):
    course_name = serializers.CharField(source='course.name', read_only=True)
    course_code = serializers.CharField(source='course.code', read_only=True)

    class Meta:
        model = Semester
        fields = '__all__'


class SubjectSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)
    course_code = serializers.CharField(source='course.code', read_only=True)
    semester_label = serializers.CharField(source='semester.label', read_only=True)

    class Meta:
        model = Subject
        fields = '__all__'


class RoomSerializer(serializers.ModelSerializer):
    class Meta:
        model = Room
        fields = '__all__'


class StudentSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source='user.full_name', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    phone = serializers.CharField(source='user.phone', read_only=True)
    gender = serializers.CharField(source='user.gender', read_only=True)
    date_of_birth = serializers.DateField(source='user.date_of_birth', read_only=True)
    address = serializers.CharField(source='user.address', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)
    first_name = serializers.CharField(write_only=True, required=False)
    last_name = serializers.CharField(write_only=True, required=False)
    user_email = serializers.EmailField(write_only=True, required=False)
    user_phone = serializers.CharField(write_only=True, required=False, allow_blank=True)
    user_password = serializers.CharField(write_only=True, required=False, allow_blank=True)
    user_username = serializers.CharField(write_only=True, required=False, allow_blank=True)
    user_gender = serializers.CharField(write_only=True, required=False, allow_blank=True)
    user_dob = serializers.DateField(write_only=True, required=False, allow_null=True)
    user_address = serializers.CharField(write_only=True, required=False, allow_blank=True)

    department_name = serializers.CharField(source='department.name', read_only=True)
    department_code = serializers.CharField(source='department.code', read_only=True)
    course_name = serializers.CharField(source='course.name', read_only=True)
    course_code = serializers.CharField(source='course.code', read_only=True)
    semester_label = serializers.CharField(source='semester.label', read_only=True)

    class Meta:
        model = Student
        fields = [
            'id', 'user', 'username', 'full_name', 'email', 'phone', 'gender', 'date_of_birth', 'address',
            'roll_number', 'admission_number', 'admission_date',
            'department', 'department_name', 'department_code',
            'course', 'course_name', 'course_code',
            'semester', 'semester_label', 'section', 'batch_year',
            'guardian_name', 'guardian_phone', 'blood_group', 'emergency_contact',
            'photo', 'status', 'qr_token',
            # write-only user creation/update fields
            'first_name', 'last_name', 'user_email', 'user_phone', 'user_password',
            'user_username', 'user_gender', 'user_dob', 'user_address',
        ]
        read_only_fields = ['id', 'user', 'qr_token']

    @transaction.atomic
    def create(self, validated_data):
        first_name = validated_data.pop('first_name', '')
        last_name = validated_data.pop('last_name', '')
        email = validated_data.pop('user_email', '')
        phone = validated_data.pop('user_phone', '')
        password = validated_data.pop('user_password', '') or 'Student@123'
        username = validated_data.pop('user_username', '') or validated_data['roll_number'].lower()
        gender = validated_data.pop('user_gender', '')
        dob = validated_data.pop('user_dob', None)
        address = validated_data.pop('user_address', '')

        if User.objects.filter(username=username).exists():
            raise serializers.ValidationError({'user_username': f'Username "{username}" is already taken.'})

        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
            phone=phone,
            gender=gender,
            date_of_birth=dob,
            address=address,
            role='student',
        )
        return Student.objects.create(user=user, **validated_data)

    @transaction.atomic
    def update(self, instance, validated_data):
        user = instance.user
        for src, dest in [
            ('first_name', 'first_name'),
            ('last_name', 'last_name'),
            ('user_email', 'email'),
            ('user_phone', 'phone'),
            ('user_gender', 'gender'),
            ('user_dob', 'date_of_birth'),
            ('user_address', 'address'),
        ]:
            if src in validated_data:
                setattr(user, dest, validated_data.pop(src))
        pwd = validated_data.pop('user_password', None)
        if pwd:
            user.set_password(pwd)
        validated_data.pop('user_username', None)
        user.save()
        return super().update(instance, validated_data)


class FacultySerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source='user.full_name', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    phone = serializers.CharField(source='user.phone', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)
    department_name = serializers.CharField(source='department.name', read_only=True)
    department_code = serializers.CharField(source='department.code', read_only=True)
    allocated_subjects_count = serializers.IntegerField(source='allocations.count', read_only=True)

    first_name = serializers.CharField(write_only=True, required=False)
    last_name = serializers.CharField(write_only=True, required=False)
    user_email = serializers.EmailField(write_only=True, required=False)
    user_phone = serializers.CharField(write_only=True, required=False, allow_blank=True)
    user_password = serializers.CharField(write_only=True, required=False, allow_blank=True)
    user_username = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = Faculty
        fields = [
            'id', 'user', 'username', 'full_name', 'email', 'phone',
            'employee_id', 'department', 'department_name', 'department_code',
            'designation', 'qualification', 'specialization', 'joining_date',
            'office_room', 'photo', 'status', 'allocated_subjects_count',
            'first_name', 'last_name', 'user_email', 'user_phone', 'user_password', 'user_username',
        ]
        read_only_fields = ['id', 'user']

    @transaction.atomic
    def create(self, validated_data):
        first_name = validated_data.pop('first_name', '')
        last_name = validated_data.pop('last_name', '')
        email = validated_data.pop('user_email', '')
        phone = validated_data.pop('user_phone', '')
        password = validated_data.pop('user_password', '') or 'Faculty@123'
        username = validated_data.pop('user_username', '') or validated_data['employee_id'].lower()

        if User.objects.filter(username=username).exists():
            raise serializers.ValidationError({'user_username': f'Username "{username}" is already taken.'})

        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
            phone=phone,
            role='faculty',
        )
        return Faculty.objects.create(user=user, **validated_data)

    @transaction.atomic
    def update(self, instance, validated_data):
        user = instance.user
        for src, dest in [
            ('first_name', 'first_name'),
            ('last_name', 'last_name'),
            ('user_email', 'email'),
            ('user_phone', 'phone'),
        ]:
            if src in validated_data:
                setattr(user, dest, validated_data.pop(src))
        pwd = validated_data.pop('user_password', None)
        if pwd:
            user.set_password(pwd)
        validated_data.pop('user_username', None)
        user.save()
        return super().update(instance, validated_data)


class ParentProfileSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source='user.full_name', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    phone = serializers.CharField(source='user.phone', read_only=True)
    student_details = StudentSerializer(source='students', many=True, read_only=True)

    class Meta:
        model = ParentProfile
        fields = ['id', 'user', 'full_name', 'email', 'phone', 'occupation', 'relationship', 'students', 'student_details']


class SubjectAllocationSerializer(serializers.ModelSerializer):
    faculty_name = serializers.CharField(source='faculty.user.full_name', read_only=True)
    faculty_employee_id = serializers.CharField(source='faculty.employee_id', read_only=True)
    subject_code = serializers.CharField(source='subject.code', read_only=True)
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    semester_label = serializers.CharField(source='semester.label', read_only=True)

    class Meta:
        model = SubjectAllocation
        fields = '__all__'


class TimetableSlotSerializer(serializers.ModelSerializer):
    day_name = serializers.CharField(source='get_day_of_week_display', read_only=True)
    subject_code = serializers.CharField(source='subject.code', read_only=True)
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    faculty_name = serializers.CharField(source='faculty.user.full_name', read_only=True)
    room_code = serializers.CharField(source='room.code', read_only=True)
    room_name = serializers.CharField(source='room.name', read_only=True)
    semester_label = serializers.CharField(source='semester.label', read_only=True)
    course_code = serializers.CharField(source='semester.course.code', read_only=True)

    class Meta:
        model = TimetableSlot
        fields = '__all__'

    def validate(self, attrs):
        from .timetable_generator import detect_slot_clashes
        semester = attrs.get('semester', getattr(self.instance, 'semester', None))
        section = attrs.get('section', getattr(self.instance, 'section', 'A'))
        faculty = attrs.get('faculty', getattr(self.instance, 'faculty', None))
        room = attrs.get('room', getattr(self.instance, 'room', None))
        day = attrs.get('day_of_week', getattr(self.instance, 'day_of_week', None))
        period = attrs.get('period_number', getattr(self.instance, 'period_number', None))
        year = attrs.get('academic_year', getattr(self.instance, 'academic_year', '2026-27'))
        exclude_id = self.instance.id if self.instance else None

        clashes = detect_slot_clashes(
            semester.id, section, faculty.id, room.id, day, period, year, exclude_id=exclude_id
        )
        if clashes:
            raise serializers.ValidationError({'clash': clashes})
        return attrs


class AttendanceRecordSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.user.full_name', read_only=True)
    student_roll = serializers.CharField(source='student.roll_number', read_only=True)
    subject_code = serializers.CharField(source='subject.code', read_only=True)
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    faculty_name = serializers.CharField(source='faculty.user.full_name', read_only=True, default='')

    class Meta:
        model = AttendanceRecord
        fields = '__all__'


class ExamSerializer(serializers.ModelSerializer):
    subject_code = serializers.CharField(source='subject.code', read_only=True)
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    semester_label = serializers.CharField(source='semester.label', read_only=True)
    course_code = serializers.CharField(source='semester.course.code', read_only=True)
    room_code = serializers.CharField(source='room.code', read_only=True, default='')
    results_count = serializers.IntegerField(source='results.count', read_only=True)

    class Meta:
        model = Exam
        fields = '__all__'


class ExamResultSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.user.full_name', read_only=True)
    student_roll = serializers.CharField(source='student.roll_number', read_only=True)
    exam_title = serializers.CharField(source='exam.title', read_only=True)
    exam_type = serializers.CharField(source='exam.exam_type', read_only=True)
    exam_date = serializers.DateField(source='exam.exam_date', read_only=True)
    max_marks = serializers.DecimalField(source='exam.max_marks', max_digits=6, decimal_places=2, read_only=True)
    pass_marks = serializers.DecimalField(source='exam.pass_marks', max_digits=6, decimal_places=2, read_only=True)
    subject_code = serializers.CharField(source='exam.subject.code', read_only=True)
    subject_name = serializers.CharField(source='exam.subject.name', read_only=True)
    semester_label = serializers.CharField(source='exam.semester.label', read_only=True)
    passed = serializers.SerializerMethodField()

    class Meta:
        model = ExamResult
        fields = '__all__'
        read_only_fields = ['grade', 'grade_point', 'entered_by', 'updated_at']

    def get_passed(self, obj):
        return obj.marks_obtained >= obj.exam.pass_marks

    def validate(self, attrs):
        exam = attrs.get('exam', getattr(self.instance, 'exam', None))
        marks = attrs.get('marks_obtained', getattr(self.instance, 'marks_obtained', None))
        if exam and marks is not None and marks > exam.max_marks:
            raise serializers.ValidationError({'marks_obtained': f'Marks cannot exceed maximum marks ({exam.max_marks}).'})
        return attrs


class FeeStructureSerializer(serializers.ModelSerializer):
    course_code = serializers.CharField(source='course.code', read_only=True)
    course_name = serializers.CharField(source='course.name', read_only=True)
    semester_label = serializers.CharField(source='semester.label', read_only=True)
    total_fee = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = FeeStructure
        fields = '__all__'


class FeePaymentSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='invoice.student.user.full_name', read_only=True)
    student_roll = serializers.CharField(source='invoice.student.roll_number', read_only=True)
    invoice_number = serializers.CharField(source='invoice.invoice_number', read_only=True)
    recorded_by_name = serializers.CharField(source='recorded_by.full_name', read_only=True, default='')

    class Meta:
        model = FeePayment
        fields = '__all__'
        read_only_fields = ['receipt_number', 'recorded_by', 'created_at']

    def validate(self, attrs):
        invoice = attrs.get('invoice')
        amount = attrs.get('amount')
        if invoice and amount:
            if amount <= Decimal('0'):
                raise serializers.ValidationError({'amount': 'Payment amount must be greater than zero.'})
            if amount > invoice.balance_amount:
                raise serializers.ValidationError({'amount': f'Amount exceeds remaining balance ({invoice.balance_amount}).'})
        return attrs


class FeeInvoiceSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.user.full_name', read_only=True)
    student_roll = serializers.CharField(source='student.roll_number', read_only=True)
    department_code = serializers.CharField(source='student.department.code', read_only=True)
    fee_title = serializers.CharField(source='fee_structure.title', read_only=True)
    balance_amount = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    payments = FeePaymentSerializer(many=True, read_only=True)

    class Meta:
        model = FeeInvoice
        fields = '__all__'
        read_only_fields = ['invoice_number', 'paid_amount', 'status', 'created_at']


class AssignmentSubmissionSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.user.full_name', read_only=True)
    student_roll = serializers.CharField(source='student.roll_number', read_only=True)
    assignment_title = serializers.CharField(source='assignment.title', read_only=True)
    max_marks = serializers.DecimalField(source='assignment.max_marks', max_digits=6, decimal_places=2, read_only=True)
    graded_by_name = serializers.CharField(source='graded_by.full_name', read_only=True, default='')

    class Meta:
        model = AssignmentSubmission
        fields = '__all__'
        read_only_fields = ['student', 'submitted_at', 'graded_by', 'graded_at', 'status']


class AssignmentSerializer(serializers.ModelSerializer):
    subject_code = serializers.CharField(source='subject.code', read_only=True)
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    faculty_name = serializers.CharField(source='faculty.user.full_name', read_only=True)
    semester_label = serializers.CharField(source='semester.label', read_only=True)
    submission_count = serializers.IntegerField(source='submissions.count', read_only=True)
    my_submission = serializers.SerializerMethodField()
    is_overdue = serializers.SerializerMethodField()

    class Meta:
        model = Assignment
        fields = '__all__'
        read_only_fields = ['faculty', 'created_at']

    def get_my_submission(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated and request.user.role == 'student':
            student = getattr(request.user, 'student_profile', None)
            if student:
                sub = obj.submissions.filter(student=student).first()
                if sub:
                    return AssignmentSubmissionSerializer(sub, context=self.context).data
        return None

    def get_is_overdue(self, obj):
        return obj.due_date < timezone.now()


class BookSerializer(serializers.ModelSerializer):
    class Meta:
        model = Book
        fields = '__all__'


class BookIssueSerializer(serializers.ModelSerializer):
    book_title = serializers.CharField(source='book.title', read_only=True)
    book_isbn = serializers.CharField(source='book.isbn', read_only=True)
    borrower_name = serializers.CharField(source='borrower.full_name', read_only=True)
    borrower_role = serializers.CharField(source='borrower.role', read_only=True)
    borrower_username = serializers.CharField(source='borrower.username', read_only=True)
    issued_by_name = serializers.CharField(source='issued_by.full_name', read_only=True, default='')
    is_overdue = serializers.BooleanField(read_only=True)

    class Meta:
        model = BookIssue
        fields = '__all__'
        read_only_fields = ['issued_by', 'return_date', 'fine_amount', 'status']


class NotificationSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(source='sender.full_name', read_only=True, default='System')
    recipient_name = serializers.CharField(source='recipient.full_name', read_only=True, default='')
    is_read = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = '__all__'
        read_only_fields = ['sender', 'created_at']

    def get_is_read(self, obj):
        read_ids = self.context.get('read_ids')
        if read_ids is not None:
            return obj.id in read_ids
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.reads.filter(user=request.user).exists()
        return False


class ActivityLogSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source='user.full_name', read_only=True, default='System')
    user_role = serializers.CharField(source='user.role', read_only=True, default='')

    class Meta:
        model = ActivityLog
        fields = '__all__'
