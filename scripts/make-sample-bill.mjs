// Generates the fictional sample bills used by "Try a sample bill".
// They are clearly marked as samples and contain no real account data.
import { writeFile } from 'node:fs/promises';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const ink = rgb(0.067, 0.102, 0.18);
const muted = rgb(0.36, 0.39, 0.47);
const amber = rgb(0.96, 0.7, 0.004);

async function bill({ file, utility, color, lines, title }) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  pdf.setAuthor('Ratecall sample data');
  pdf.setSubject('Fictional sample bill for trying Ratecall');
  pdf.setCreationDate(new Date('2026-12-01T00:00:00Z'));
  pdf.setModificationDate(new Date('2026-12-01T00:00:00Z'));
  const page = pdf.addPage([612, 792]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  page.drawRectangle({ x: 0, y: 712, width: 612, height: 80, color });
  page.drawText(utility, { x: 48, y: 744, size: 22, font: bold, color: rgb(1, 1, 1) });
  page.drawText('SAMPLE BILL - FICTIONAL - FOR TRYING RATECALL ONLY', {
    x: 48,
    y: 724,
    size: 9,
    font: bold,
    color: rgb(1, 1, 1),
  });

  let y = 670;
  for (const [label, value, style] of lines) {
    if (label === '---') {
      page.drawLine({
        start: { x: 48, y: y + 6 },
        end: { x: 564, y: y + 6 },
        thickness: 0.8,
        color: muted,
      });
      y -= 14;
      continue;
    }
    const font = style === 'bold' ? bold : regular;
    page.drawText(label, { x: 48, y, size: 11, font, color: style === 'muted' ? muted : ink });
    if (value) {
      const width = font.widthOfTextAtSize(value, 11);
      page.drawText(value, { x: 564 - width, y, size: 11, font, color: ink });
    }
    y -= 22;
  }
  page.drawRectangle({
    x: 48,
    y: 60,
    width: 516,
    height: 44,
    color: rgb(1, 0.96, 0.82),
    borderColor: amber,
    borderWidth: 1,
  });
  page.drawText('This bill is made up. The utility, account and amounts do not exist.', {
    x: 60,
    y: 78,
    size: 10,
    font: regular,
    color: ink,
  });
  await writeFile(file, await pdf.save({ useObjectStreams: false }));
  console.log(`wrote ${file}`);
}

const out = new URL('../apps/web/public/samples/', import.meta.url);

await bill({
  file: new URL('sample-electric-bill.pdf', out),
  utility: 'Cedar Hollow Electric',
  title: 'Sample electric bill',
  color: ink,
  lines: [
    ['Account Number', 'SAMPLE-0000-0000', 'muted'],
    ['Statement Date', '11/04/2026', 'muted'],
    ['Service Period: 10/02/2026 - 11/01/2026 (30 days)', ''],
    ['Rate Schedule: RS - Residential Service', ''],
    ['---'],
    ['Meter Reading', 'Current 45,210  Previous 44,086'],
    ['Total kWh Used', '1,124', 'bold'],
    ['---'],
    ['Basic Customer Charge', '$14.00'],
    ['Energy Charge 1,124 kWh @ $0.1180 per kWh', '$132.63'],
    ['Sales Tax 7%', '$10.26'],
    ['---'],
    ['Total Amount Due', '$156.89', 'bold'],
  ],
});

await bill({
  file: new URL('sample-gas-bill.pdf', out),
  utility: 'Keystone Hearth Gas',
  title: 'Sample gas bill',
  color: rgb(0.184, 0.435, 0.929),
  lines: [
    ['Account Number', 'SAMPLE-1111-2222', 'muted'],
    ['Billing period Nov 3, 2026 to Dec 2, 2026', ''],
    ['Billing days: 29', ''],
    ['Rate: Rate RS Residential Service', ''],
    ['---'],
    ['CCF used 82', ''],
    ['Therm factor 1.036', ''],
    ['---'],
    ['Customer Charge', '$16.75'],
    ['Distribution Charge 85.0 therms @ $0.5140', '$43.69'],
    ['Gas Supply Charge 85.0 therms @ $0.6100', '$51.85'],
    ['---'],
    ['Amount due: $112.29', '', 'bold'],
  ],
});
