"""PDF receipt and result sheet generation utilities (ReportLab)."""
import io


def generate_fee_receipt_pdf(payment):
    """Return a BytesIO PDF buffer for a FeePayment receipt."""
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.units import cm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=2 * cm, leftMargin=2 * cm, topMargin=2 * cm, bottomMargin=2 * cm)
    styles = getSampleStyleSheet()

    title_style = ParagraphStyle('ERPTitle', parent=styles['Heading1'], textColor=colors.HexColor('#1D4ED8'), fontSize=20, spaceAfter=4)
    subtitle_style = ParagraphStyle('ERPSub', parent=styles['Normal'], textColor=colors.HexColor('#475569'), fontSize=10, spaceAfter=16)
    section_style = ParagraphStyle('ERPSec', parent=styles['Heading3'], textColor=colors.HexColor('#0F172A'), fontSize=12, spaceBefore=12, spaceAfter=6)

    invoice = payment.invoice
    student = invoice.student
    structure = invoice.fee_structure

    elements = [
        Paragraph('EduPulse University ERP', title_style),
        Paragraph('OFFICIAL FEE PAYMENT RECEIPT', subtitle_style),
        Spacer(1, 8),
    ]

    info_data = [
        ['Receipt No:', payment.receipt_number, 'Payment Date:', str(payment.payment_date)],
        ['Invoice No:', invoice.invoice_number, 'Payment Method:', payment.get_payment_method_display()],
        ['Student Name:', student.user.full_name, 'Roll Number:', student.roll_number],
        ['Department:', student.department.name, 'Course / Sem:', f'{student.course.code} - {student.semester.label}'],
        ['Transaction Ref:', payment.transaction_ref or 'N/A', 'Status:', invoice.get_status_display()],
    ]
    info_table = Table(info_data, colWidths=[3.3 * cm, 5.2 * cm, 3.3 * cm, 5.2 * cm])
    info_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (0, -1), colors.HexColor('#EFF6FF')),
        ('BACKGROUND', (2, 0), (2, -1), colors.HexColor('#EFF6FF')),
        ('TEXTCOLOR', (0, 0), (-1, -1), colors.HexColor('#0F172A')),
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTNAME', (2, 0), (2, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E1')),
        ('PADDING', (0, 0), (-1, -1), 6),
    ]))
    elements.append(info_table)
    elements.append(Paragraph('Fee Breakdown', section_style))

    fee_data = [
        ['Component', 'Amount (INR)'],
        ['Tuition Fee', f'{structure.tuition_fee:,.2f}'],
        ['Laboratory Fee', f'{structure.lab_fee:,.2f}'],
        ['Library Fee', f'{structure.library_fee:,.2f}'],
        ['Examination Fee', f'{structure.exam_fee:,.2f}'],
        ['Miscellaneous Fee', f'{structure.misc_fee:,.2f}'],
        ['Total Invoice Amount', f'{invoice.total_amount:,.2f}'],
        ['Total Paid To Date', f'{invoice.paid_amount:,.2f}'],
        ['Amount Paid (This Receipt)', f'{payment.amount:,.2f}'],
        ['Remaining Balance', f'{invoice.balance_amount:,.2f}'],
    ]
    fee_table = Table(fee_data, colWidths=[11 * cm, 6 * cm])
    fee_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1D4ED8')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTNAME', (0, 6), (-1, 9), 'Helvetica-Bold'),
        ('BACKGROUND', (0, 8), (-1, 8), colors.HexColor('#DBEAFE')),
        ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
        ('FONTSIZE', (0, 0), (-1, -1), 9.5),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E1')),
        ('PADDING', (0, 0), (-1, -1), 6),
    ]))
    elements.append(fee_table)
    elements.append(Spacer(1, 20))
    elements.append(Paragraph(
        'This is a computer-generated receipt issued by EduPulse Integrated Student Management System and does not require a physical signature.',
        styles['Normal'],
    ))

    doc.build(elements)
    buffer.seek(0)
    return buffer


def generate_result_sheet_pdf(student, results, gpa):
    """Return a BytesIO PDF buffer for a student's official result sheet."""
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.units import cm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=2 * cm, leftMargin=2 * cm, topMargin=2 * cm, bottomMargin=2 * cm)
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle('ResTitle', parent=styles['Heading1'], textColor=colors.HexColor('#1D4ED8'), fontSize=20, spaceAfter=4)
    subtitle_style = ParagraphStyle('ResSub', parent=styles['Normal'], textColor=colors.HexColor('#475569'), fontSize=10, spaceAfter=14)

    elements = [
        Paragraph('EduPulse University ERP', title_style),
        Paragraph('STUDENT ACADEMIC RESULT SHEET', subtitle_style),
    ]

    header_table = Table([
        ['Student Name:', student.user.full_name, 'Roll Number:', student.roll_number],
        ['Department:', student.department.name, 'Course:', student.course.name],
        ['Semester:', student.semester.label, 'Computed GPA:', f'{gpa:.2f} / 10.00'],
    ], colWidths=[3.2 * cm, 5.8 * cm, 3.0 * cm, 5.0 * cm])
    header_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (0, -1), colors.HexColor('#EFF6FF')),
        ('BACKGROUND', (2, 0), (2, -1), colors.HexColor('#EFF6FF')),
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTNAME', (2, 0), (2, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E1')),
        ('PADDING', (0, 0), (-1, -1), 6),
    ]))
    elements.append(header_table)
    elements.append(Spacer(1, 14))

    rows = [['Subject Code', 'Subject Name', 'Exam', 'Marks', 'Max', 'Grade', 'GP']]
    for r in results:
        rows.append([
            r.exam.subject.code,
            r.exam.subject.name,
            r.exam.get_exam_type_display(),
            f'{r.marks_obtained:.1f}',
            f'{r.exam.max_marks:.1f}',
            r.grade,
            f'{r.grade_point:.1f}',
        ])
    if len(rows) == 1:
        rows.append(['-', 'No published exam results yet', '-', '-', '-', '-', '-'])

    table = Table(rows, colWidths=[2.3 * cm, 5.4 * cm, 2.3 * cm, 1.8 * cm, 1.8 * cm, 1.6 * cm, 1.6 * cm])
    table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1D4ED8')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 8.5),
        ('ALIGN', (3, 0), (-1, -1), 'CENTER'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E1')),
        ('PADDING', (0, 0), (-1, -1), 6),
    ]))
    elements.append(table)
    elements.append(Spacer(1, 18))
    elements.append(Paragraph(f'Cumulative GPA: {gpa:.2f} / 10.00', styles['Heading3']))
    doc.build(elements)
    buffer.seek(0)
    return buffer
