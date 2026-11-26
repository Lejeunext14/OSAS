import ExcelJS from 'exceljs';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * Generates the Excel version of OMSU Form SOA-05-A
 * "Monitoring Tool for Student's Clubs and Organization Action Plan" (Rev. 01).
 *
 * The output is a blank, fillable organization form. It intentionally contains
 * no student records — only the form header, the six action-plan columns, one
 * example row, blank rows, and the signatory block.
 *
 * Usage: npx tsx scripts/generate-org-action-plan-template.ts
 */
const OUTPUT = join(
  process.cwd(),
  'templates',
  'OMSU-SOA-05-A-Organization-Action-Plan-Template.xlsx'
);

const NAVY = 'FF0A2351';
const LIGHT_BLUE = 'FFEAF0F8';
const LIGHT_GRAY = 'FFF3F4F6';
const SAMPLE_YELLOW = 'FFFFF8E1';
const BORDER_GRAY = 'FFB7BCC4';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: BORDER_GRAY } },
  left: { style: 'thin', color: { argb: BORDER_GRAY } },
  bottom: { style: 'thin', color: { argb: BORDER_GRAY } },
  right: { style: 'thin', color: { argb: BORDER_GRAY } },
};

const workbook = new ExcelJS.Workbook();
workbook.creator = 'OMSC Office of Student Affairs and Services';
workbook.created = new Date();
workbook.modified = new Date();
workbook.title = "Monitoring Tool for Student's Clubs and Organization Action Plan";
workbook.subject = 'OMSU Form SOA-05-A (Rev. 01)';

const ws = workbook.addWorksheet('Action Plan', {
  pageSetup: {
    paperSize: 9, // A4
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
  },
  views: [{ state: 'frozen', ySplit: 15 }],
});

ws.columns = [
  { width: 42 },
  { width: 38 },
  { width: 18 },
  { width: 30 },
  { width: 34 },
  { width: 15 },
];

function mergedLine(row: number, text: string, options: {
  bold?: boolean;
  size?: number;
  color?: string;
  height?: number;
  italic?: boolean;
} = {}): void {
  ws.mergeCells(`A${row}:F${row}`);
  const cell = ws.getCell(`A${row}`);
  cell.value = text;
  cell.font = {
    bold: options.bold,
    italic: options.italic,
    size: options.size ?? 10,
    color: { argb: options.color ?? 'FF111827' },
    name: 'Arial',
  };
  cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  ws.getRow(row).height = options.height ?? 16;
}

function fieldRow(row: number, label: string): void {
  ws.mergeCells(`A${row}:B${row}`);
  ws.mergeCells(`C${row}:F${row}`);

  const labelCell = ws.getCell(`A${row}`);
  labelCell.value = label;
  labelCell.font = { bold: true, size: 10, name: 'Arial', color: { argb: 'FF111827' } };
  labelCell.alignment = { horizontal: 'left', vertical: 'middle' };

  const inputCell = ws.getCell(`C${row}`);
  inputCell.value = '';
  inputCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT_BLUE } };
  inputCell.border = THIN_BORDER;
  inputCell.font = { size: 10, name: 'Arial' };
  inputCell.alignment = { horizontal: 'left', vertical: 'middle' };
  ws.getRow(row).height = 24;
}

// ── University letterhead ────────────────────────────────────────────────
mergedLine(1, 'Republic of the Philippines', { size: 10 });
mergedLine(2, 'OCCIDENTAL MINDORO STATE UNIVERSITY', { bold: true, size: 13, color: NAVY, height: 22 });
mergedLine(3, 'Labangan, San Jose, Occidental Mindoro', { size: 9 });
mergedLine(4, 'Website: www.omsc.edu.ph    Email address: sas@omsc.edu.ph', { size: 9 });
mergedLine(5, 'Tele/Fax: (043) 457-0231', { size: 9 });
mergedLine(6, 'Office of the Student Affairs and Services', { bold: true, size: 10, height: 20 });

ws.getRow(7).height = 8;

// ── Organization details ─────────────────────────────────────────────────
fieldRow(8, 'Name of Organization:');
fieldRow(9, 'Campus:');
fieldRow(10, 'Semester, A.Y.:');

ws.mergeCells('A11:F11');
const note = ws.getCell('A11');
note.value = "Fill in the fields above, replace the sample row with your organization's actual plan, then save and upload this file.";
note.font = { italic: true, size: 8, color: { argb: 'FF6B7280' }, name: 'Arial' };
note.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
ws.getRow(11).height = 22;

// ── Form title ───────────────────────────────────────────────────────────
ws.mergeCells('A13:F13');
const title = ws.getCell('A13');
title.value = "MONITORING TOOL FOR STUDENT'S CLUBS AND ORGANIZATION ACTION PLAN";
title.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' }, name: 'Arial' };
title.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
title.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
ws.getRow(13).height = 30;

ws.getRow(14).height = 6;

// ── Table header ─────────────────────────────────────────────────────────
const headers = [
  'OBJECTIVES',
  'ACTIVITIES',
  'TIMELINE',
  'KEY PERSON/S INVOLVED',
  'ACTUAL ACCOMPLISHMENT',
  'VARIANCE',
];
const headerRow = ws.getRow(15);
headerRow.values = headers;
headerRow.height = 34;
headerRow.eachCell((cell) => {
  cell.font = { bold: true, size: 9, color: { argb: 'FFFFFFFF' }, name: 'Arial' };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  cell.border = THIN_BORDER;
});

// ── Sample row (reference only) ──────────────────────────────────────────
const sampleRow = ws.getRow(16);
sampleRow.values = [
  'SAMPLE — Objectives must be SMART and verifiable, e.g. 90% of the students attended student assemblies',
  'Orientation Program; General Assembly',
  'August 2021; September 2021',
  'Students of the Campus, Organization Officers',
  '95% of the students attended the Orientation Program',
  '+5%',
];
sampleRow.height = 52;
sampleRow.eachCell((cell) => {
  cell.font = { italic: true, size: 9, color: { argb: 'FF6B7280' }, name: 'Arial' };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SAMPLE_YELLOW } };
  cell.alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
  cell.border = THIN_BORDER;
});

// ── Blank plan rows ──────────────────────────────────────────────────────
const FIRST_BLANK_ROW = 17;
const LAST_BLANK_ROW = 38;
for (let rowNumber = FIRST_BLANK_ROW; rowNumber <= LAST_BLANK_ROW; rowNumber += 1) {
  const row = ws.getRow(rowNumber);
  row.height = 44;
  for (let column = 1; column <= 6; column += 1) {
    const cell = row.getCell(column);
    cell.font = { size: 9, name: 'Arial' };
    cell.alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
    cell.border = THIN_BORDER;
    if (rowNumber % 2 === 0) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT_GRAY } };
    }
  }
}

// ── Signatories ──────────────────────────────────────────────────────────
ws.getRow(40).height = 12;

const signatoryLabels: Array<[string, string]> = [
  ['A41:B41', 'Prepared by:'],
  ['C41:D41', 'Noted by:'],
  ['E41:F41', 'Verified by:'],
];
for (const [range, label] of signatoryLabels) {
  ws.mergeCells(range);
  const cell = ws.getCell(range.split(':')[0]);
  cell.value = label;
  cell.font = { bold: true, size: 9, name: 'Arial' };
  cell.alignment = { horizontal: 'center', vertical: 'bottom' };
}

for (const range of ['A42:B42', 'C42:D42', 'E42:F42']) {
  ws.mergeCells(range);
  const cell = ws.getCell(range.split(':')[0]);
  cell.border = { bottom: { style: 'medium', color: { argb: 'FF111827' } } };
}
ws.getRow(42).height = 34;

const signatoryTitles: Array<[string, string]> = [
  ['A43:B43', 'Mayor/Governor/President'],
  ['C43:D43', 'Adviser'],
  ['E43:F43', 'SAS Coordinator'],
];
for (const [range, label] of signatoryTitles) {
  ws.mergeCells(range);
  const cell = ws.getCell(range.split(':')[0]);
  cell.value = label;
  cell.font = { size: 8, italic: true, name: 'Arial', color: { argb: 'FF4B5563' } };
  cell.alignment = { horizontal: 'center', vertical: 'top', wrapText: true };
}

ws.pageSetup.printArea = 'A1:F43';
ws.pageSetup.printTitlesRow = '15:15';

// ── Instructions sheet ───────────────────────────────────────────────────
const help = workbook.addWorksheet('Instructions');
help.columns = [{ width: 4 }, { width: 108 }];
help.getColumn(1).width = 4;

const instructionsTitle = help.getCell('B1');
instructionsTitle.value = 'How to use this template';
instructionsTitle.font = { bold: true, size: 14, color: { argb: NAVY }, name: 'Arial' };
help.getRow(1).height = 28;

const instructions = [
  'Download and open this file in Microsoft Excel.',
  'Go to the "Action Plan" sheet.',
  'Fill in the Name of Organization, Campus, and Semester/A.Y. fields.',
  'Replace the yellow sample row with your organization\'s actual objectives, activities, timeline, key persons, accomplishments, and variance.',
  'Add more rows as needed. Do not change or remove the six column headings.',
  'Save the completed file as .xlsx.',
  'Upload the completed file in the Uploads page. SAS will review and verify it.',
];
instructions.forEach((text, index) => {
  const row = index + 3;
  help.getCell(`B${row}`).value = `${index + 1}. ${text}`;
  help.getCell(`B${row}`).font = { size: 10, name: 'Arial' };
  help.getCell(`B${row}`).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
  help.getRow(row).height = 30;
});

help.getCell('B12').value =
  'This template does not contain student records. It is the official organization action-plan form only.';
help.getCell('B12').font = { italic: true, size: 9, color: { argb: 'FF6B7280' }, name: 'Arial' };
help.getCell('B12').alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
help.getRow(12).height = 30;

mkdirSync(dirname(OUTPUT), { recursive: true });
await workbook.xlsx.writeFile(OUTPUT);
console.log(`Wrote ${OUTPUT}`);
