import PDFDocument from 'pdfkit';

export interface ClearanceSlipRequirement {
  name: string;
  category: string;
  status: string;
  verifiedAt: Date | null;
  remarks: string | null;
}

export interface ClearanceSlipData {
  schoolId: string;
  name: string;
  course: string | null;
  department: string | null;
  year: string | null;
  section: string | null;
  campus: string | null;
  status: string | null;
  activeTerm: string;
  progress: number;
  overallStatus: 'CLEARED' | 'IN PROGRESS';
  requirements: ClearanceSlipRequirement[];
}

const STATUS_COLORS: Record<string, string> = {
  CLEARED: '#16a34a',
  SUBMITTED: '#2563eb',
  PENDING: '#d97706',
  FLAGGED: '#dc2626',
  DEFICIENT: '#dc2626',
};

function truncate(value: string | null, max: number): string {
  if (!value) return '';
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function dateOnly(value: Date | null): string {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}

export function buildClearanceSlipPdf(data: ClearanceSlipData, generatedAt: Date = new Date()): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(chunk as Buffer));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header
    doc.fontSize(20).fillColor('#0A2351').text('OMSC SYNC', { align: 'center' });
    doc.fontSize(13).fillColor('#111827').text('Student Clearance Slip', { align: 'center' });
    doc.fontSize(9).fillColor('#6b7280').text(`Active Term: ${data.activeTerm}`, { align: 'center' });
    doc.moveDown(1.2);

    // Student info
    doc.fontSize(10).fillColor('#111827');
    doc.text(`Name: ${data.name}`);
    doc.text(`Student Number: ${data.schoolId}`);
    doc.text(`Course: ${data.course || '—'}    Department: ${data.department || '—'}`);
    doc.text(`Year Level: ${data.year || '—'}    Section: ${data.section || '—'}    Campus: ${data.campus || '—'}`);
    doc.text(`Enrollment Status: ${data.status || '—'}`);
    doc.moveDown(1.2);

    // Overall status
    doc.fontSize(11)
      .fillColor(data.overallStatus === 'CLEARED' ? '#16a34a' : '#d97706')
      .text(`Overall Status: ${data.overallStatus}   (${data.progress}% complete)`);
    doc.moveDown(0.9);

    // Requirement table
    const startX = 48;
    const colWidths = [26, 185, 100, 60, 72, 78];
    const headers = ['No.', 'Requirement', 'Category', 'Status', 'Verified At', 'Remarks'];
    const tableWidth = colWidths.reduce((a, b) => a + b, 0);

    let y = doc.y;
    doc.rect(startX, y, tableWidth, 18).fill('#0A2351');
    let x = startX + 4;
    doc.fontSize(8).fillColor('#FFFFFF');
    headers.forEach((header, i) => {
      doc.text(header, x, y + 5, { width: colWidths[i], height: 10, ellipsis: true });
      x += colWidths[i];
    });
    y += 18;

    data.requirements.forEach((req, idx) => {
      if (y > doc.page.height - 60) {
        doc.addPage();
        y = 48;
      }
      const cells = [
        String(idx + 1),
        truncate(req.name, 34),
        truncate(req.category, 22),
        req.status,
        dateOnly(req.verifiedAt),
        truncate(req.remarks, 18),
      ];
      doc.save();
      if (idx % 2 === 0) doc.rect(startX, y, tableWidth, 15).fill('#f3f4f6');
      x = startX + 4;
      cells.forEach((cell, i) => {
        const color = i === 3 ? STATUS_COLORS[cell] || '#111827' : '#111827';
        doc.fillColor(color).text(cell, x, y + 4, { width: colWidths[i] - 6, height: 11, ellipsis: true });
        x += colWidths[i];
      });
      doc.restore();
      y += 15;
    });

    // Footer
    doc.fontSize(8).fillColor('#6b7280');
    doc.text(`Generated on ${generatedAt.toISOString()}`, 48, doc.page.height - 84, { align: 'right' });
    doc.fillColor('#111827').text('Prepared by the Office of Student Affairs Services (SAS)', 48, doc.page.height - 70, {
      align: 'center',
    });

    doc.end();
  });
}
