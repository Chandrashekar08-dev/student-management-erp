"""Management command to seed realistic sample data for all ERP modules."""
import random
from datetime import date, time, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from erp.models import (
    ActivityLog, Assignment, AssignmentSubmission, AttendanceRecord, Book, BookIssue,
    Course, Department, Exam, ExamResult, Faculty, FeeInvoice, FeePayment, FeeStructure,
    Notification, ParentProfile, Room, Semester, Student, Subject, SubjectAllocation,
    TimetableSlot,
)
from erp.timetable_generator import generate_timetable

User = get_user_model()


class Command(BaseCommand):
    help = 'Seed realistic demonstration data for EduPulse Student Management ERP.'

    def handle(self, *args, **options):
        random.seed(42)
        today = timezone.localdate()
        self.stdout.write(self.style.NOTICE('Seeding EduPulse ERP database...'))

        # 1. Admin Account
        admin, _ = User.objects.get_or_create(
            username='admin',
            defaults={
                'email': 'admin@edupulse.edu',
                'first_name': 'Arjun',
                'last_name': 'Mehta',
                'role': 'admin',
                'phone': '+91 98200 10001',
                'is_staff': True,
                'is_superuser': True,
                'gender': 'male',
                'address': 'Administrative Block, EduPulse Campus',
            },
        )
        admin.set_password('Admin@123')
        admin.role = 'admin'
        admin.save()

        # 2. Departments
        dept_defs = [
            ('CSE', 'Computer Science & Engineering', 'Dr. Priya Nair', 2008, 'AI, systems, cloud and software engineering.'),
            ('ECE', 'Electronics & Communication', 'Dr. Rajesh Kulkarni', 2010, 'Embedded systems, VLSI and telecom.'),
            ('MBA', 'Master of Business Administration', 'Dr. Kavita Rao', 2012, 'Finance, marketing and analytics.'),
        ]
        depts = {}
        for code, name, head, year, desc in dept_defs:
            d, _ = Department.objects.get_or_create(
                code=code, defaults={'name': name, 'head_name': head, 'established_year': year, 'description': desc}
            )
            depts[code] = d

        # 3. Courses
        course_defs = [
            ('BTECH-CSE', 'B.Tech Computer Science', depts['CSE'], 4, 8),
            ('BTECH-ECE', 'B.Tech Electronics & Comm.', depts['ECE'], 4, 8),
            ('MBA-GEN', 'MBA General Management', depts['MBA'], 2, 4),
        ]
        courses = {}
        for code, name, dept, dur, sems in course_defs:
            c, _ = Course.objects.get_or_create(
                code=code, defaults={'name': name, 'department': dept, 'duration_years': dur, 'total_semesters': sems}
            )
            courses[code] = c

        # 4. Semesters
        semesters = {}
        for code, course in courses.items():
            sem_num = 3 if code.startswith('BTECH') else 1
            sem, _ = Semester.objects.get_or_create(
                course=course,
                number=sem_num,
                academic_year='2026-27',
                defaults={
                    'label': f'Semester {sem_num}',
                    'start_date': today - timedelta(days=60),
                    'end_date': today + timedelta(days=90),
                    'is_current': True,
                },
            )
            semesters[code] = sem

        # 5. Rooms
        room_defs = [
            ('CS-101', 'Lecture Hall 101', 'Tech Block A', 65, 'classroom'),
            ('CS-102', 'Lecture Hall 102', 'Tech Block A', 60, 'classroom'),
            ('EC-201', 'Seminar Room 201', 'Tech Block B', 55, 'classroom'),
            ('MB-301', 'Management Hall 301', 'Business Wing', 50, 'seminar'),
            ('LAB-1', 'Computing Lab 1', 'Tech Block A', 40, 'lab'),
            ('LAB-2', 'Electronics Lab 2', 'Tech Block B', 35, 'lab'),
        ]
        for code, name, bldg, cap, rtype in room_defs:
            Room.objects.get_or_create(
                code=code, defaults={'name': name, 'building': bldg, 'capacity': cap, 'room_type': rtype}
            )

        # 6. Subjects
        subject_defs = [
            ('CS301', 'Data Structures & Algorithms', depts['CSE'], courses['BTECH-CSE'], semesters['BTECH-CSE'], 4, 'theory', 4),
            ('CS302', 'Database Management Systems', depts['CSE'], courses['BTECH-CSE'], semesters['BTECH-CSE'], 4, 'theory', 3),
            ('CS303', 'Operating Systems', depts['CSE'], courses['BTECH-CSE'], semesters['BTECH-CSE'], 3, 'theory', 3),
            ('CS304', 'DBMS & SQL Laboratory', depts['CSE'], courses['BTECH-CSE'], semesters['BTECH-CSE'], 2, 'lab', 2),
            ('EC301', 'Digital Signal Processing', depts['ECE'], courses['BTECH-ECE'], semesters['BTECH-ECE'], 4, 'theory', 3),
            ('EC302', 'Microprocessors & Controllers', depts['ECE'], courses['BTECH-ECE'], semesters['BTECH-ECE'], 3, 'theory', 3),
            ('EC303', 'VLSI Design Lab', depts['ECE'], courses['BTECH-ECE'], semesters['BTECH-ECE'], 2, 'lab', 2),
            ('MB101', 'Financial Accounting', depts['MBA'], courses['MBA-GEN'], semesters['MBA-GEN'], 3, 'theory', 3),
            ('MB102', 'Business Analytics', depts['MBA'], courses['MBA-GEN'], semesters['MBA-GEN'], 3, 'theory', 3),
        ]
        subjects = {}
        for code, name, dept, course, sem, credits, stype, hrs in subject_defs:
            sub, _ = Subject.objects.get_or_create(
                code=code,
                defaults={
                    'name': name, 'department': dept, 'course': course, 'semester': sem,
                    'credits': credits, 'subject_type': stype, 'weekly_hours': hrs,
                },
            )
            subjects[code] = sub

        # 7. Faculty (including demo account 'faculty')
        faculty_defs = [
            ('faculty', 'FAC-101', 'Dr. Priya', 'Nair', 'priya.nair@edupulse.edu', depts['CSE'], 'Professor & HOD', 'Ph.D. Computer Science', 'Algorithms & AI', 'A-204'),
            ('fac_vikram', 'FAC-102', 'Prof. Vikram', 'Desai', 'vikram.desai@edupulse.edu', depts['CSE'], 'Associate Professor', 'M.Tech CSE', 'Databases & Cloud', 'A-207'),
            ('fac_rajesh', 'FAC-103', 'Dr. Rajesh', 'Kulkarni', 'rajesh.k@edupulse.edu', depts['ECE'], 'Professor & HOD', 'Ph.D. ECE', 'Signal Processing', 'B-108'),
            ('fac_kavita', 'FAC-104', 'Dr. Kavita', 'Rao', 'kavita.rao@edupulse.edu', depts['MBA'], 'Professor & HOD', 'Ph.D. Finance', 'Corporate Finance', 'C-302'),
        ]
        faculties = {}
        for uname, eid, fn, ln, email, dept, desig, qual, spec, room in faculty_defs:
            u, _ = User.objects.get_or_create(
                username=uname,
                defaults={'email': email, 'first_name': fn, 'last_name': ln, 'role': 'faculty', 'phone': '+91 98201 20001'},
            )
            u.set_password('Faculty@123')
            u.role = 'faculty'
            u.save()
            f, _ = Faculty.objects.get_or_create(
                employee_id=eid,
                defaults={
                    'user': u, 'department': dept, 'designation': desig, 'qualification': qual,
                    'specialization': spec, 'office_room': room, 'joining_date': date(2020, 7, 15),
                },
            )
            faculties[uname] = f

        # 8. Subject Allocations
        alloc_defs = [
            (faculties['faculty'], subjects['CS301'], semesters['BTECH-CSE'], 'A'),
            (faculties['fac_vikram'], subjects['CS302'], semesters['BTECH-CSE'], 'A'),
            (faculties['faculty'], subjects['CS303'], semesters['BTECH-CSE'], 'A'),
            (faculties['fac_vikram'], subjects['CS304'], semesters['BTECH-CSE'], 'A'),
            (faculties['fac_rajesh'], subjects['EC301'], semesters['BTECH-ECE'], 'A'),
            (faculties['fac_rajesh'], subjects['EC302'], semesters['BTECH-ECE'], 'A'),
            (faculties['fac_rajesh'], subjects['EC303'], semesters['BTECH-ECE'], 'A'),
            (faculties['fac_kavita'], subjects['MB101'], semesters['MBA-GEN'], 'A'),
            (faculties['fac_kavita'], subjects['MB102'], semesters['MBA-GEN'], 'A'),
        ]
        for fac, sub, sem, sec in alloc_defs:
            SubjectAllocation.objects.get_or_create(
                subject=sub, semester=sem, section=sec, academic_year='2026-27',
                defaults={'faculty': fac},
            )

        # 9. Auto-Generate Clash-Free Timetables
        for code, sem in semesters.items():
            if not TimetableSlot.objects.filter(semester=sem, section='A').exists():
                generate_timetable(sem, section='A', academic_year='2026-27')

        # 10. Students (including demo account 'student')
        student_defs = [
            ('student', 'CS24001', 'ADM-2024-001', 'Aarav', 'Sharma', 'aarav.sharma@edupulse.edu', 'BTECH-CSE', 'male', 'O+', 'Suresh Sharma', '+91 98111 11001'),
            ('stu_ananya', 'CS24002', 'ADM-2024-002', 'Ananya', 'Verma', 'ananya.verma@edupulse.edu', 'BTECH-CSE', 'female', 'A+', 'Ramesh Verma', '+91 98111 11002'),
            ('stu_rohan', 'CS24003', 'ADM-2024-003', 'Rohan', 'Patel', 'rohan.patel@edupulse.edu', 'BTECH-CSE', 'male', 'B+', 'Dinesh Patel', '+91 98111 11003'),
            ('stu_meera', 'CS24004', 'ADM-2024-004', 'Meera', 'Iyer', 'meera.iyer@edupulse.edu', 'BTECH-CSE', 'female', 'AB+', 'Krishnan Iyer', '+91 98111 11004'),
            ('stu_kabir', 'CS24005', 'ADM-2024-005', 'Kabir', 'Singh', 'kabir.singh@edupulse.edu', 'BTECH-CSE', 'male', 'O-', 'Harpreet Singh', '+91 98111 11005'),
            ('stu_sneha', 'CS24006', 'ADM-2024-006', 'Sneha', 'Reddy', 'sneha.reddy@edupulse.edu', 'BTECH-CSE', 'female', 'A-', 'Venkat Reddy', '+91 98111 11006'),
            ('stu_aditya', 'EC24001', 'ADM-2024-007', 'Aditya', 'Joshi', 'aditya.joshi@edupulse.edu', 'BTECH-ECE', 'male', 'B+', 'Prakash Joshi', '+91 98111 11007'),
            ('stu_divya', 'EC24002', 'ADM-2024-008', 'Divya', 'Menon', 'divya.menon@edupulse.edu', 'BTECH-ECE', 'female', 'O+', 'Mohan Menon', '+91 98111 11008'),
            ('stu_nikhil', 'EC24003', 'ADM-2024-009', 'Nikhil', 'Kapoor', 'nikhil.kapoor@edupulse.edu', 'BTECH-ECE', 'male', 'A+', 'Sanjay Kapoor', '+91 98111 11009'),
            ('stu_pooja', 'MB26001', 'ADM-2026-010', 'Pooja', 'Agarwal', 'pooja.agarwal@edupulse.edu', 'MBA-GEN', 'female', 'B-', 'Alok Agarwal', '+91 98111 11010'),
            ('stu_siddharth', 'MB26002', 'ADM-2026-011', 'Siddharth', 'Gupta', 'siddharth.g@edupulse.edu', 'MBA-GEN', 'male', 'O+', 'Manoj Gupta', '+91 98111 11011'),
            ('stu_tanvi', 'MB26003', 'ADM-2026-012', 'Tanvi', 'Kulkarni', 'tanvi.k@edupulse.edu', 'MBA-GEN', 'female', 'AB+', 'Anil Kulkarni', '+91 98111 11012'),
        ]
        students = {}
        for uname, roll, adm, fn, ln, email, ccode, gender, bg, gname, gphone in student_defs:
            u, _ = User.objects.get_or_create(
                username=uname,
                defaults={
                    'email': email, 'first_name': fn, 'last_name': ln, 'role': 'student',
                    'gender': gender, 'phone': gphone, 'date_of_birth': date(2005, 5, 14),
                    'address': 'EduPulse Student Hostel, Campus Road',
                },
            )
            u.set_password('Student@123')
            u.role = 'student'
            u.save()
            course = courses[ccode]
            st, _ = Student.objects.get_or_create(
                roll_number=roll,
                defaults={
                    'user': u, 'admission_number': adm, 'department': course.department,
                    'course': course, 'semester': semesters[ccode], 'section': 'A',
                    'batch_year': '2024-28' if ccode.startswith('BTECH') else '2026-28',
                    'guardian_name': gname, 'guardian_phone': gphone, 'blood_group': bg,
                    'emergency_contact': gphone, 'admission_date': date(2024, 8, 1),
                },
            )
            students[uname] = st

        # 11. Parent Account linked to demo student 'Aarav Sharma' & 'Ananya Verma'
        parent_user, _ = User.objects.get_or_create(
            username='parent',
            defaults={
                'email': 'parent@edupulse.edu', 'first_name': 'Suresh', 'last_name': 'Sharma',
                'role': 'parent', 'phone': '+91 98111 11001',
            },
        )
        parent_user.set_password('Parent@123')
        parent_user.role = 'parent'
        parent_user.save()
        parent_profile, _ = ParentProfile.objects.get_or_create(
            user=parent_user, defaults={'occupation': 'Senior Architect', 'relationship': 'father'}
        )
        parent_profile.students.add(students['student'])

        # 12. Attendance Records (12 working days; intentionally make Rohan & Nikhil lower for alerts)
        low_att_users = {'stu_rohan', 'stu_nikhil'}
        mid_att_users = {'stu_kabir', 'stu_siddharth'}
        working_days = [today - timedelta(days=i) for i in range(1, 18) if (today - timedelta(days=i)).weekday() < 5][:12]

        for uname, st in students.items():
            st_subjects = list(Subject.objects.filter(semester=st.semester)[:3])
            for d in working_days:
                for sub in st_subjects:
                    if AttendanceRecord.objects.filter(student=st, subject=sub, date=d).exists():
                        continue
                    r = random.random()
                    if uname in low_att_users:
                        st_status = 'present' if r < 0.54 else ('leave' if r < 0.64 else 'absent')
                    elif uname in mid_att_users:
                        st_status = 'present' if r < 0.72 else ('leave' if r < 0.80 else 'absent')
                    else:
                        st_status = 'present' if r < 0.88 else ('leave' if r < 0.94 else 'absent')
                    alloc = SubjectAllocation.objects.filter(subject=sub).first()
                    AttendanceRecord.objects.create(
                        student=st, subject=sub, faculty=alloc.faculty if alloc else None,
                        date=d, status=st_status,
                    )

        # 13. Exams & Results
        exam_defs = [
            ('Mid-Term Exam 2026', 'midterm', semesters['BTECH-CSE'], subjects['CS301'], today - timedelta(days=20), time(10, 0), 100, 40, True),
            ('Mid-Term Exam 2026', 'midterm', semesters['BTECH-CSE'], subjects['CS302'], today - timedelta(days=18), time(10, 0), 100, 40, True),
            ('Unit Quiz 1', 'quiz', semesters['BTECH-CSE'], subjects['CS303'], today - timedelta(days=8), time(11, 0), 100, 40, True),
            ('End-Term Practical', 'practical', semesters['BTECH-CSE'], subjects['CS304'], today + timedelta(days=10), time(14, 0), 100, 40, False),
            ('Mid-Term Exam 2026', 'midterm', semesters['BTECH-ECE'], subjects['EC301'], today - timedelta(days=19), time(10, 0), 100, 40, True),
            ('Mid-Term Exam 2026', 'midterm', semesters['BTECH-ECE'], subjects['EC302'], today - timedelta(days=15), time(10, 0), 100, 40, True),
            ('Mid-Term Exam 2026', 'midterm', semesters['MBA-GEN'], subjects['MB101'], today - timedelta(days=14), time(10, 0), 100, 40, True),
            ('Mid-Term Exam 2026', 'midterm', semesters['MBA-GEN'], subjects['MB102'], today + timedelta(days=7), time(10, 0), 100, 40, False),
        ]
        for title, etype, sem, sub, edate, stime, maxm, passm, published in exam_defs:
            exam, _ = Exam.objects.get_or_create(
                title=title, subject=sub, semester=sem,
                defaults={
                    'exam_type': etype, 'exam_date': edate, 'start_time': stime,
                    'duration_minutes': 120, 'max_marks': Decimal(maxm),
                    'pass_marks': Decimal(passm), 'is_published': published,
                    'room': Room.objects.first(),
                },
            )
            if published:
                sem_students = Student.objects.filter(semester=sem)
                for idx, st in enumerate(sem_students):
                    if ExamResult.objects.filter(exam=exam, student=st).exists():
                        continue
                    uname = st.user.username
                    if uname in low_att_users:
                        marks = random.randint(36, 52)
                    elif uname in mid_att_users:
                        marks = random.randint(55, 69)
                    elif uname == 'student':
                        marks = random.randint(82, 94)
                    else:
                        marks = random.randint(68, 93)
                    ExamResult.objects.create(
                        exam=exam, student=st, marks_obtained=Decimal(marks),
                        entered_by=admin, remarks='Evaluated',
                    )

        # 14. Fee Structures, Invoices & Payments
        for code, course in courses.items():
            fs, _ = FeeStructure.objects.get_or_create(
                course=course, semester=semesters[code], academic_year='2026-27',
                defaults={
                    'title': f'{course.code} Semester Fee 2026-27',
                    'tuition_fee': Decimal('45000.00') if code.startswith('BTECH') else Decimal('65000.00'),
                    'lab_fee': Decimal('5000.00') if code.startswith('BTECH') else Decimal('2000.00'),
                    'library_fee': Decimal('1500.00'),
                    'exam_fee': Decimal('2500.00'),
                    'misc_fee': Decimal('1000.00'),
                    'due_date': today + timedelta(days=15),
                },
            )
            for idx, st in enumerate(Student.objects.filter(course=course, semester=semesters[code])):
                inv, created = FeeInvoice.objects.get_or_create(
                    student=st, fee_structure=fs,
                    defaults={
                        'total_amount': fs.total_fee,
                        'due_date': today - timedelta(days=5) if idx == 2 else fs.due_date,
                    },
                )
                if created:
                    if idx % 3 == 0:
                        amt = fs.total_fee
                        FeePayment.objects.create(
                            invoice=inv, amount=amt, payment_date=today - timedelta(days=12),
                            payment_method='upi', transaction_ref=f'UPI{random.randint(100000,999999)}',
                            recorded_by=admin,
                        )
                        inv.paid_amount = amt
                        inv.save()
                    elif idx % 3 == 1:
                        amt = (fs.total_fee / 2).quantize(Decimal('0.01'))
                        FeePayment.objects.create(
                            invoice=inv, amount=amt, payment_date=today - timedelta(days=7),
                            payment_method='card', transaction_ref=f'CRD{random.randint(100000,999999)}',
                            recorded_by=admin,
                        )
                        inv.paid_amount = amt
                        inv.save()

        # 15. Assignments & Submissions
        asn_defs = [
            ('Binary Search Trees Implementation', 'Implement insert, delete, search and traversals in Python or C++.', subjects['CS301'], faculties['faculty'], semesters['BTECH-CSE'], timezone.now() + timedelta(days=5)),
            ('ER Diagram & Normalization Report', 'Design a 3NF schema for a Hospital Management System.', subjects['CS302'], faculties['fac_vikram'], semesters['BTECH-CSE'], timezone.now() + timedelta(days=9)),
            ('CPU Scheduling Comparison', 'Compare FCFS, SJF and Round Robin turnaround times.', subjects['CS303'], faculties['faculty'], semesters['BTECH-CSE'], timezone.now() - timedelta(days=2)),
            ('FFT Filter Design', 'Design and analyze a low-pass FIR filter in MATLAB/Python.', subjects['EC301'], faculties['fac_rajesh'], semesters['BTECH-ECE'], timezone.now() + timedelta(days=6)),
            ('Financial Ratio Analysis', 'Analyze balance sheet ratios for two listed firms.', subjects['MB101'], faculties['fac_kavita'], semesters['MBA-GEN'], timezone.now() + timedelta(days=8)),
        ]
        for title, desc, sub, fac, sem, due in asn_defs:
            asn, _ = Assignment.objects.get_or_create(
                title=title, subject=sub, semester=sem,
                defaults={'description': desc, 'faculty': fac, 'section': 'A', 'due_date': due, 'max_marks': Decimal('20.00')},
            )
            if title == 'CPU Scheduling Comparison':
                for uname in ('student', 'stu_ananya', 'stu_meera'):
                    AssignmentSubmission.objects.get_or_create(
                        assignment=asn, student=students[uname],
                        defaults={
                            'submission_text': 'Completed benchmark charts comparing FCFS, SJF, and Round Robin.',
                            'marks_awarded': Decimal('18.00') if uname == 'student' else Decimal('16.50'),
                            'feedback': 'Well-structured report with clear turnaround metrics.',
                            'status': 'graded',
                            'graded_by': fac.user,
                            'graded_at': timezone.now() - timedelta(days=1),
                        },
                    )

        # 16. Library Books & Issues
        book_defs = [
            ('978-0262033848', 'Introduction to Algorithms', 'Thomas H. Cormen', 'MIT Press', 'Computer Science', 2022, 'A-12', 6),
            ('978-0073523323', 'Database System Concepts', 'Abraham Silberschatz', 'McGraw-Hill', 'Computer Science', 2020, 'A-15', 5),
            ('978-1118063330', 'Operating System Concepts', 'Silberschatz & Galvin', 'Wiley', 'Computer Science', 2019, 'A-18', 4),
            ('978-0131988422', 'Digital Signal Processing', 'John G. Proakis', 'Pearson', 'Electronics', 2021, 'B-04', 4),
            ('978-0134580845', 'Financial Management', 'Eugene F. Brigham', 'Cengage', 'Management', 2022, 'C-09', 5),
            ('978-0132350884', 'Clean Code', 'Robert C. Martin', 'Prentice Hall', 'Software Engineering', 2018, 'A-22', 3),
        ]
        books = {}
        for isbn, title, author, pub, cat, year, shelf, copies in book_defs:
            b, _ = Book.objects.get_or_create(
                isbn=isbn,
                defaults={
                    'title': title, 'author': author, 'publisher': pub, 'category': cat,
                    'publication_year': year, 'shelf_location': shelf,
                    'total_copies': copies, 'available_copies': copies,
                },
            )
            books[isbn] = b

        if not BookIssue.objects.exists():
            # Active issue for demo student
            b1 = books['978-0262033848']
            BookIssue.objects.create(
                book=b1, borrower=students['student'].user, issued_by=admin,
                issue_date=today - timedelta(days=5), due_date=today + timedelta(days=9), status='issued',
            )
            b1.available_copies = max(0, b1.available_copies - 1)
            b1.save()
            # Overdue issue for demo visibility
            b2 = books['978-0073523323']
            BookIssue.objects.create(
                book=b2, borrower=students['stu_rohan'].user, issued_by=admin,
                issue_date=today - timedelta(days=21), due_date=today - timedelta(days=7), status='overdue',
            )
            b2.available_copies = max(0, b2.available_copies - 1)
            b2.save()

        # 17. Notifications & Announcements
        if not Notification.objects.exists():
            notif_defs = [
                ('Annual Tech Fest — PulseTech 2026', 'Registrations are now open for hackathons, robotics, and paper presentations. Register by next Friday.', 'announcement', 'high', 'all', None, '/notifications'),
                ('Mid-Term Results Published', 'Mid-Term Exam 2026 results for B.Tech CSE, ECE and MBA are now live under the Examinations module.', 'exam', 'normal', 'all', None, '/exams'),
                ('Attendance Shortage Alert', 'Your current attendance is below 75%. Please meet your faculty advisor to avoid exam debarment.', 'attendance', 'urgent', 'user', students['stu_rohan'].user, '/attendance'),
                ('Upcoming Fee Payment Due Date', 'Please clear pending semester fee invoices before the due date to avoid late penalties.', 'fee', 'high', 'student', None, '/fees'),
                ('Assignment Deadline Reminder', 'Binary Search Trees Implementation is due in 5 days. Upload your submission through the portal.', 'assignment', 'normal', 'student', None, '/assignments'),
                ('Library Return Reminder', 'Your borrowed book "Database System Concepts" is overdue. Kindly return it at the central library desk.', 'library', 'high', 'user', students['stu_rohan'].user, '/library'),
            ]
            for title, msg, cat, prio, role, recipient, url in notif_defs:
                Notification.objects.create(
                    title=title, message=msg, category=cat, priority=prio,
                    target_role=role, recipient=recipient, sender=admin, action_url=url,
                )

        # 18. Activity Logs
        if not ActivityLog.objects.exists():
            ActivityLog.objects.create(user=admin, module='System', action='Initialized ERP', description='Loaded sample departments, courses, faculty, students, and schedules.')
            ActivityLog.objects.create(user=admin, module='Timetable', action='Auto-Generated Timetable', description='Created clash-free weekly timetables for B.Tech CSE, ECE, and MBA.')
            ActivityLog.objects.create(user=faculties['faculty'].user, module='Attendance', action='Marked Attendance', description='Updated daily attendance for CS301 and CS303.')
            ActivityLog.objects.create(user=admin, module='Exams', action='Published Results', description='Published Mid-Term Exam 2026 scores with automatic GPA calculation.')

        self.stdout.write(self.style.SUCCESS('EduPulse ERP sample data seeded successfully!'))
        self.stdout.write('Demo Credentials:')
        self.stdout.write('  Admin   : admin / Admin@123')
        self.stdout.write('  Faculty : faculty / Faculty@123')
        self.stdout.write('  Student : student / Student@123')
        self.stdout.write('  Parent  : parent / Parent@123')
