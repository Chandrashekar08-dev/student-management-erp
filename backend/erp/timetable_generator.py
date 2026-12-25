"""Automatic timetable generation with clash detection."""
from datetime import time
from django.db import transaction

from .models import Room, SubjectAllocation, TimetableSlot

DEFAULT_PERIOD_TIMES = {
    1: (time(9, 0), time(9, 55)),
    2: (time(10, 0), time(10, 55)),
    3: (time(11, 10), time(12, 5)),
    4: (time(12, 10), time(13, 5)),
    5: (time(14, 0), time(14, 55)),
    6: (time(15, 0), time(15, 55)),
}


def detect_slot_clashes(semester_id, section, faculty_id, room_id, day_of_week, period_number, academic_year, exclude_id=None):
    """Return a list of clash descriptions if placing a slot violates any constraint."""
    clashes = []
    base = TimetableSlot.objects.filter(
        day_of_week=day_of_week,
        period_number=period_number,
        academic_year=academic_year,
    )
    if exclude_id:
        base = base.exclude(id=exclude_id)

    section_clash = base.filter(semester_id=semester_id, section=section).select_related('subject').first()
    if section_clash:
        clashes.append(
            f'Section {section} already has {section_clash.subject.code} in this slot.'
        )

    faculty_clash = base.filter(faculty_id=faculty_id).select_related('faculty__user', 'semester').first()
    if faculty_clash:
        clashes.append(
            f'Faculty {faculty_clash.faculty.user.full_name} is already teaching {faculty_clash.semester.label} ({faculty_clash.section}).'
        )

    room_clash = base.filter(room_id=room_id).select_related('room', 'subject').first()
    if room_clash:
        clashes.append(
            f'Room {room_clash.room.code} is already booked for {room_clash.subject.code}.'
        )

    return clashes


def generate_timetable(semester, section='A', academic_year='2026-27', days=(0, 1, 2, 3, 4), periods_per_day=6, clear_existing=True):
    """
    Generate a clash-free weekly timetable for a given semester & section
    using SubjectAllocation records and available Rooms.
    """
    allocations = list(
        SubjectAllocation.objects.filter(
            semester=semester,
            section=section,
            academic_year=academic_year,
        ).select_related('subject', 'faculty', 'faculty__user')
    )
    if not allocations:
        # Fallback: include allocations for the semester regardless of section
        allocations = list(
            SubjectAllocation.objects.filter(semester=semester).select_related('subject', 'faculty', 'faculty__user')
        )

    if not allocations:
        return {
            'created_count': 0,
            'unscheduled': [],
            'message': 'No subject allocations found for this semester. Please allocate faculty to subjects first.',
        }

    rooms = list(Room.objects.all().order_by('room_type', 'code'))
    if not rooms:
        return {
            'created_count': 0,
            'unscheduled': [],
            'message': 'No classrooms or labs configured. Please add rooms first.',
        }

    lab_rooms = [r for r in rooms if r.room_type == 'lab'] or rooms
    class_rooms = [r for r in rooms if r.room_type == 'classroom'] or rooms

    created_slots = []
    unscheduled = []

    with transaction.atomic():
        if clear_existing:
            TimetableSlot.objects.filter(
                semester=semester,
                section=section,
                academic_year=academic_year,
            ).delete()

        # Track existing occupied (faculty, day, period) & (room, day, period) & (day, period)
        existing = TimetableSlot.objects.filter(academic_year=academic_year)
        busy_faculty = {(s.faculty_id, s.day_of_week, s.period_number) for s in existing}
        busy_rooms = {(s.room_id, s.day_of_week, s.period_number) for s in existing}
        busy_section = {
            (s.day_of_week, s.period_number)
            for s in existing.filter(semester=semester, section=section)
        }

        # Track subject count per day to spread subjects evenly across the week
        subject_per_day = {}
        period_numbers = list(range(1, min(periods_per_day, 6) + 1))

        # Schedule higher weekly-hour subjects first (labs/core priority)
        sorted_allocs = sorted(
            allocations,
            key=lambda a: (0 if a.subject.subject_type == 'lab' else 1, -a.subject.weekly_hours),
        )

        for alloc in sorted_allocs:
            hours_needed = max(1, min(alloc.subject.weekly_hours, 6))
            candidate_rooms = lab_rooms if alloc.subject.subject_type == 'lab' else class_rooms
            placed = 0

            # Two passes: pass 1 prefers max 1 class per subject per day; pass 2 allows repeats
            for allow_same_day in (False, True):
                if placed >= hours_needed:
                    break
                for day in days:
                    if placed >= hours_needed:
                        break
                    if not allow_same_day and subject_per_day.get((alloc.subject_id, day), 0) >= 1:
                        continue
                    for period in period_numbers:
                        if placed >= hours_needed:
                            break
                        if (day, period) in busy_section:
                            continue
                        if (alloc.faculty_id, day, period) in busy_faculty:
                            continue
                        free_room = next(
                            (r for r in candidate_rooms if (r.id, day, period) not in busy_rooms),
                            None,
                        )
                        if not free_room:
                            continue

                        start_t, end_t = DEFAULT_PERIOD_TIMES.get(period, (time(9, 0), time(9, 55)))
                        slot = TimetableSlot.objects.create(
                            semester=semester,
                            section=section,
                            subject=alloc.subject,
                            faculty=alloc.faculty,
                            room=free_room,
                            day_of_week=day,
                            period_number=period,
                            start_time=start_t,
                            end_time=end_t,
                            academic_year=academic_year,
                        )
                        created_slots.append(slot)
                        busy_section.add((day, period))
                        busy_faculty.add((alloc.faculty_id, day, period))
                        busy_rooms.add((free_room.id, day, period))
                        subject_per_day[(alloc.subject_id, day)] = subject_per_day.get((alloc.subject_id, day), 0) + 1
                        placed += 1

            if placed < hours_needed:
                unscheduled.append({
                    'subject_code': alloc.subject.code,
                    'subject_name': alloc.subject.name,
                    'requested_hours': hours_needed,
                    'scheduled_hours': placed,
                })

    return {
        'created_count': len(created_slots),
        'unscheduled': unscheduled,
        'message': (
            f'Successfully generated {len(created_slots)} clash-free timetable slots.'
            if not unscheduled
            else f'Generated {len(created_slots)} slots; {len(unscheduled)} subject(s) partially scheduled due to resource conflicts.'
        ),
    }
