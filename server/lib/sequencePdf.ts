import path from "node:path";
import PDFDocument from "pdfkit";
import ArabicReshaper from "arabic-reshaper";
import bidiFactory from "bidi-js";

const FONT_PATH = path.join(process.cwd(), "server/assets/fonts/Amiri-Regular.ttf");
const FONT_NAME = "Amiri";
const MARGIN = 50;
const BODY_SIZE = 12;
const SUBHEADING_SIZE = 13;
const HEADING_SIZE = 16;
const TITLE_SIZE = 20;
const TEXT_COLOR = "#111827";
const MUTED_COLOR = "#4b5563";
const GRID_COLOR = "#d1d5db";
const PRESENCE_COLOR = "#1d4ed8";
const RATE_COLOR = "#059669";
const BOYS_COLOR = "#1d4ed8";
const GIRLS_COLOR = "#db2777";
const CHART_HEIGHT = 150;
const CHART_AXIS_WIDTH = 34;
const CHART_LABEL_AREA = 22;

export type SequencePdfSession = {
  title: string;
  date: string;
  summary: string;
  present: number | null;
  total: number | null;
  presentBoys: number | null;
  presentGirls: number | null;
  highlights: string[];
  issues: string[];
};

export type SequencePdfInput = {
  title: string;
  period: string;
  question: string;
  note: string;
  overview: string;
  answer: string;
  strengths: string[];
  improvements: string[];
  recommendations: string[];
  sessions: SequencePdfSession[];
};

const bidi = bidiFactory();

function toVisualOrder(logical: string): string {
  const shaped = ArabicReshaper.convertArabic(logical);
  const levels = bidi.getEmbeddingLevels(shaped, "rtl");
  const chars = shaped.split("");
  for (const [start, end] of bidi.getReorderSegments(shaped, levels)) {
    const reversed = chars.slice(start, end + 1).reverse();
    chars.splice(start, reversed.length, ...reversed);
  }
  return chars.join("");
}

function wrapLogical(doc: PDFKit.PDFDocument, text: string, width: number): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && doc.widthOfString(toVisualOrder(candidate)) > width) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function ensureSpace(doc: PDFKit.PDFDocument, height: number) {
  if (doc.y + height > doc.page.height - MARGIN) doc.addPage();
}

function drawRtlLine(doc: PDFKit.PDFDocument, logical: string, size: number, color = TEXT_COLOR) {
  const width = doc.page.width - MARGIN * 2;
  doc.fontSize(size).fillColor(color);
  for (const line of wrapLogical(doc, logical, width)) {
    const height = doc.currentLineHeight(true);
    ensureSpace(doc, height);
    doc.text(toVisualOrder(line), MARGIN, doc.y, { width, align: "right", lineBreak: false });
    doc.y += height * 0.4;
  }
}

function drawHeading(doc: PDFKit.PDFDocument, text: string, size = HEADING_SIZE) {
  ensureSpace(doc, size * 3);
  doc.y += 8;
  drawRtlLine(doc, text, size);
}

function drawBulletSection(doc: PDFKit.PDFDocument, heading: string, items: string[]) {
  if (items.length === 0) return;
  drawHeading(doc, heading, SUBHEADING_SIZE);
  for (const item of items) {
    drawRtlLine(doc, `• ${item}`, BODY_SIZE);
  }
}

function drawCentered(
  doc: PDFKit.PDFDocument,
  logical: string,
  x: number,
  y: number,
  width: number,
  size: number,
  color: string,
) {
  doc.fontSize(size).fillColor(color).text(toVisualOrder(logical), x, y, {
    width,
    align: "center",
    lineBreak: false,
  });
}

function drawKpis(doc: PDFKit.PDFDocument, items: { label: string; value: string }[]) {
  const gap = 8;
  const boxHeight = 56;
  ensureSpace(doc, boxHeight + 14);
  const boxWidth = (doc.page.width - MARGIN * 2 - gap * (items.length - 1)) / items.length;
  const top = doc.y;
  items.forEach((item, i) => {
    const x = MARGIN + i * (boxWidth + gap);
    doc.roundedRect(x, top, boxWidth, boxHeight, 6).fillAndStroke("#f3f4f6", GRID_COLOR);
    drawCentered(doc, item.value, x, top + 8, boxWidth, 18, TEXT_COLOR);
    drawCentered(doc, item.label, x, top + 34, boxWidth, 9, MUTED_COLOR);
  });
  doc.y = top + boxHeight + 14;
}

function drawBarChart(
  doc: PDFKit.PDFDocument,
  options: {
    title: string;
    labels: string[];
    values: (number | null)[];
    yMax: number;
    color: string;
    format: (value: number) => string;
  },
) {
  ensureSpace(doc, CHART_HEIGHT + CHART_LABEL_AREA + 60);
  drawHeading(doc, options.title, SUBHEADING_SIZE);

  const baseline = doc.y + 18 + CHART_HEIGHT;
  const left = MARGIN + CHART_AXIS_WIDTH;
  const width = doc.page.width - MARGIN * 2 - CHART_AXIS_WIDTH;
  const slot = width / options.labels.length;
  const barWidth = Math.min(28, slot * 0.6);

  for (const tick of [0, options.yMax / 2, options.yMax]) {
    const y = baseline - (tick / options.yMax) * CHART_HEIGHT;
    doc.moveTo(left, y).lineTo(left + width, y).lineWidth(0.5).strokeColor(GRID_COLOR).stroke();
    doc
      .fillColor(MUTED_COLOR)
      .fontSize(8)
      .text(String(Math.round(tick)), MARGIN, y - 4, { width: CHART_AXIS_WIDTH - 6, align: "right", lineBreak: false });
  }

  options.labels.forEach((label, i) => {
    const value = options.values[i];
    const centerX = left + slot * i + slot / 2;
    if (value !== null) {
      const barHeight = (value / options.yMax) * CHART_HEIGHT;
      doc.rect(centerX - barWidth / 2, baseline - barHeight, barWidth, barHeight).fill(options.color);
      doc
        .fillColor(TEXT_COLOR)
        .fontSize(8)
        .text(options.format(value), centerX - slot / 2, baseline - barHeight - 11, {
          width: slot,
          align: "center",
          lineBreak: false,
        });
    }
    doc
      .fillColor(MUTED_COLOR)
      .fontSize(7)
      .text(label, centerX - slot / 2, baseline + 4, { width: slot, align: "center", lineBreak: false });
  });

  doc.y = baseline + CHART_LABEL_AREA;
}

function drawGroupedBarChart(
  doc: PDFKit.PDFDocument,
  options: {
    title: string;
    labels: string[];
    series: { name: string; color: string; values: (number | null)[] }[];
    yMax: number;
  },
) {
  ensureSpace(doc, CHART_HEIGHT + CHART_LABEL_AREA + 70);
  drawHeading(doc, options.title, SUBHEADING_SIZE);

  // Légende (ordre visuel RTL : premier élément à droite).
  const legendY = doc.y;
  let legendX = doc.page.width - MARGIN;
  for (const serie of options.series) {
    const labelWidth = doc.fontSize(9).widthOfString(toVisualOrder(serie.name));
    legendX -= labelWidth;
    doc.fontSize(9).fillColor(MUTED_COLOR).text(toVisualOrder(serie.name), legendX, legendY, { lineBreak: false });
    legendX -= 16;
    doc.rect(legendX, legendY + 1, 10, 10).fill(serie.color);
    legendX -= 14;
  }
  doc.y = legendY + 16;

  const baseline = doc.y + 18 + CHART_HEIGHT;
  const left = MARGIN + CHART_AXIS_WIDTH;
  const width = doc.page.width - MARGIN * 2 - CHART_AXIS_WIDTH;
  const slot = width / options.labels.length;
  const seriesCount = options.series.length;
  const groupWidth = Math.min(slot * 0.7, 14 * seriesCount + 6 * (seriesCount - 1));
  const barWidth = (groupWidth - 6 * (seriesCount - 1)) / seriesCount;

  for (const tick of [0, options.yMax / 2, options.yMax]) {
    const y = baseline - (tick / options.yMax) * CHART_HEIGHT;
    doc.moveTo(left, y).lineTo(left + width, y).lineWidth(0.5).strokeColor(GRID_COLOR).stroke();
    doc
      .fillColor(MUTED_COLOR)
      .fontSize(8)
      .text(String(Math.round(tick)), MARGIN, y - 4, { width: CHART_AXIS_WIDTH - 6, align: "right", lineBreak: false });
  }

  options.labels.forEach((label, i) => {
    const centerX = left + slot * i + slot / 2;
    const groupLeft = centerX - groupWidth / 2;
    options.series.forEach((serie, s) => {
      const value = serie.values[i];
      if (value === null) return;
      const barHeight = (value / options.yMax) * CHART_HEIGHT;
      const x = groupLeft + s * (barWidth + 6);
      doc.rect(x, baseline - barHeight, barWidth, barHeight).fill(serie.color);
      doc
        .fillColor(TEXT_COLOR)
        .fontSize(7)
        .text(String(Math.round(value)), x - 3, baseline - barHeight - 10, {
          width: barWidth + 6,
          align: "center",
          lineBreak: false,
        });
    });
    doc
      .fillColor(MUTED_COLOR)
      .fontSize(7)
      .text(label, centerX - slot / 2, baseline + 4, { width: slot, align: "center", lineBreak: false });
  });

  doc.y = baseline + CHART_LABEL_AREA;
}

function average(values: number[]): number | null {
  return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

function formatNumber(value: number | null, suffix = ""): string {
  if (value === null) return "—";
  return `${Number.isInteger(value) ? value : value.toFixed(1)}${suffix}`;
}

function shortDate(isoDate: string): string {
  return isoDate.length >= 10 ? `${isoDate.slice(8, 10)}/${isoDate.slice(5, 7)}` : "";
}

function attendanceLine(session: SequencePdfSession): string {
  const parts: string[] = [];
  if (session.present === null) {
    parts.push("الحضور الإجمالي: غير مذكور في التقرير");
  } else if (session.total === null || session.total === 0) {
    parts.push(`الحضور الإجمالي: ${session.present}`);
  } else {
    const rate = Math.round((session.present / session.total) * 100);
    parts.push(`الحضور الإجمالي: ${session.present} من ${session.total} (${rate}%)`);
  }
  if (session.presentBoys !== null || session.presentGirls !== null) {
    parts.push(`الذكور: ${session.presentBoys ?? "—"} | الإناث: ${session.presentGirls ?? "—"}`);
  }
  return parts.join(" — ");
}

function drawCoverPage(doc: PDFKit.PDFDocument, params: SequencePdfInput) {
  const centerY = doc.page.height / 2 - 60;
  doc.y = centerY;
  drawCentered(doc, params.title, MARGIN, doc.y, doc.page.width - MARGIN * 2, 26, TEXT_COLOR);
  doc.y = centerY + 40;
  drawCentered(doc, params.period, MARGIN, doc.y, doc.page.width - MARGIN * 2, 14, MUTED_COLOR);
  const lineY = centerY + 70;
  doc
    .moveTo(doc.page.width / 2 - 60, lineY)
    .lineTo(doc.page.width / 2 + 60, lineY)
    .lineWidth(1.5)
    .strokeColor(PRESENCE_COLOR)
    .stroke();
  doc.y = lineY + 16;
  drawCentered(
    doc,
    `${params.sessions.length} حصة — تم الإنشاء بواسطة Adnane.ai`,
    MARGIN,
    doc.y,
    doc.page.width - MARGIN * 2,
    10,
    MUTED_COLOR,
  );
}

function drawPageFooters(doc: PDFKit.PDFDocument) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    // La page de garde (index 0) n'affiche pas de pagination.
    if (i === range.start) continue;
    const label = `${i - range.start} / ${range.count - 1}`;
    // Rester strictement au-dessus de la marge basse : un y situé dans la
    // marge déclenche chez PDFKit un saut de page (donc une page vide en
    // plus) au lieu d'un simple dessin de pied de page.
    doc
      .fontSize(8)
      .fillColor(MUTED_COLOR)
      .text(label, MARGIN, doc.page.height - MARGIN - 16, {
        width: doc.page.width - MARGIN * 2,
        align: "center",
        lineBreak: false,
      });
  }
}

export function buildSequencePdf(params: SequencePdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: MARGIN, bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.registerFont(FONT_NAME, FONT_PATH);
    doc.font(FONT_NAME);

    const { sessions } = params;
    const presentValues = sessions.flatMap((session) => (session.present === null ? [] : [session.present]));
    const rates = sessions.map((session) =>
      session.present !== null && session.total !== null && session.total > 0
        ? (session.present / session.total) * 100
        : null,
    );
    const rateValues = rates.filter((rate): rate is number => rate !== null);
    const boysValues = sessions.flatMap((session) => (session.presentBoys === null ? [] : [session.presentBoys]));
    const girlsValues = sessions.flatMap((session) => (session.presentGirls === null ? [] : [session.presentGirls]));
    const hasGenderData = boysValues.length > 0 || girlsValues.length > 0;

    drawCoverPage(doc, params);
    doc.addPage();

    drawRtlLine(doc, params.title, TITLE_SIZE);
    drawRtlLine(doc, params.period, BODY_SIZE);
    doc.y += 8;
    drawRtlLine(doc, `السؤال المركزي: ${params.question}`, BODY_SIZE);
    if (params.note) {
      drawRtlLine(doc, `ملاحظة القائد: ${params.note}`, BODY_SIZE);
    }
    doc.y += 10;

    drawKpis(doc, [
      { label: "تقارير محللة", value: String(sessions.length) },
      { label: "حصص بمعطيات حضور", value: String(presentValues.length) },
      { label: "متوسط الحضور", value: formatNumber(average(presentValues)) },
      { label: "متوسط نسبة الحضور", value: formatNumber(average(rateValues), "%") },
    ]);

    if (hasGenderData) {
      drawKpis(doc, [
        { label: "مجموع الحضور الذكور", value: String(boysValues.reduce((sum, v) => sum + v, 0)) },
        { label: "مجموع الحضور الإناث", value: String(girlsValues.reduce((sum, v) => sum + v, 0)) },
        { label: "متوسط الحضور للحصة (ذكور)", value: formatNumber(average(boysValues)) },
        { label: "متوسط الحضور للحصة (إناث)", value: formatNumber(average(girlsValues)) },
      ]);
    }

    drawHeading(doc, "الخلاصة العامة");
    drawRtlLine(doc, params.overview, BODY_SIZE);
    drawHeading(doc, "الإجابة عن السؤال المركزي");
    drawRtlLine(doc, params.answer, BODY_SIZE);

    if (presentValues.length > 0) {
      const labels = sessions.map((session, i) => shortDate(session.date) || String(i + 1));

      if (hasGenderData) {
        const maxGender = Math.max(1, ...boysValues, ...girlsValues);
        drawGroupedBarChart(doc, {
          title: "إحصائيات كل حصة على حدة: الحضور حسب الجنس",
          labels,
          series: [
            { name: "ذكور", color: BOYS_COLOR, values: sessions.map((session) => session.presentBoys) },
            { name: "إناث", color: GIRLS_COLOR, values: sessions.map((session) => session.presentGirls) },
          ],
          yMax: Math.ceil(maxGender * 1.15),
        });
      }

      const maxPresent = Math.max(...presentValues);
      drawBarChart(doc, {
        title: "إحصائيات المرحلة ككل: مجموع الحضور في كل حصة",
        labels,
        values: sessions.map((session) => session.present),
        yMax: Math.max(1, Math.ceil(maxPresent * 1.15)),
        color: PRESENCE_COLOR,
        format: (value) => String(value),
      });
      if (rateValues.length > 0) {
        drawBarChart(doc, {
          title: "إحصائيات المرحلة ككل: نسبة الحضور في كل حصة",
          labels,
          values: rates,
          yMax: 100,
          color: RATE_COLOR,
          format: (value) => `${Math.round(value)}%`,
        });
      }
    } else {
      drawHeading(doc, "المعطيات الرقمية");
      drawRtlLine(doc, "لم تتضمن التقارير المحللة أعداد حضور، لذلك لم تُرسم المخططات.", BODY_SIZE, MUTED_COLOR);
    }

    drawBulletSection(doc, "نقاط القوة", params.strengths);
    drawBulletSection(doc, "نقاط التحسين", params.improvements);
    drawBulletSection(doc, "التوصيات", params.recommendations);

    doc.addPage();
    drawHeading(doc, "تفاصيل الحصص");
    sessions.forEach((session, i) => {
      ensureSpace(doc, 90);
      drawHeading(doc, `الحصة ${i + 1}: ${session.title} (${session.date})`, SUBHEADING_SIZE);
      drawRtlLine(doc, attendanceLine(session), BODY_SIZE, MUTED_COLOR);
      if (session.summary) {
        drawRtlLine(doc, session.summary, BODY_SIZE);
      }
      drawBulletSection(doc, "أبرز النقاط", session.highlights);
      drawBulletSection(doc, "الملاحظات", session.issues);
    });

    drawPageFooters(doc);
    doc.end();
  });
}
