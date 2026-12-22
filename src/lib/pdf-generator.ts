import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
} from "pdf-lib";
import QRCode from "qrcode";
import type { AllCmsSettings } from "@/db/defaults";
import type {
  AcademicYear,
  DocType,
  DormRoom,
  Registration,
} from "@/db/schema";
import {
  DOC_TYPE_LABELS,
  EDUCATION_LEVEL_LABELS,
  GENDER_LABELS,
  STATUS_META,
  formatBirthDate,
  formatWibDate,
  formatWibDateTime,
  getInitials,
} from "./formatters";

const EMERALD = rgb(15 / 255, 81 / 255, 50 / 255); // #0F5132
const EMERALD_SOFT = rgb(232 / 255, 243 / 255, 238 / 255); // #E8F3EE
const AMBER = rgb(180 / 255, 83 / 255, 9 / 255); // #B45309
const CHARCOAL = rgb(24 / 255, 24 / 255, 27 / 255); // #18181B
const MUTED = rgb(82 / 255, 82 / 255, 91 / 255); // #52525B
const BORDER = rgb(212 / 255, 212 / 255, 216 / 255); // #D4D4D8
const WHITE = rgb(1, 1, 1);

function sanitizePdfText(value: string): string {
  // Standard PDF WinAnsi fonts only support Latin-1 printable characters
  return value
    .replace(/[\r\n]+/g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
    .trim();
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const clean = sanitizePdfText(text);
  if (!clean) return ["-"];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : ["-"];
}

function drawKeyValueRow(
  page: PDFPage,
  label: string,
  value: string,
  x: number,
  y: number,
  labelWidth: number,
  maxValueWidth: number,
  fontRegular: PDFFont,
  fontBold: PDFFont,
  fontSize = 10
): number {
  page.drawText(sanitizePdfText(label), {
    x,
    y,
    size: fontSize,
    font: fontRegular,
    color: MUTED,
  });
  page.drawText(":", {
    x: x + labelWidth - 8,
    y,
    size: fontSize,
    font: fontRegular,
    color: MUTED,
  });

  const lines = wrapText(value, fontBold, fontSize, maxValueWidth);
  let cursorY = y;
  for (const line of lines) {
    page.drawText(line, {
      x: x + labelWidth,
      y: cursorY,
      size: fontSize,
      font: fontBold,
      color: CHARCOAL,
    });
    cursorY -= fontSize + 5;
  }
  return cursorY;
}

async function generateQrPngBytes(url: string): Promise<Buffer> {
  return QRCode.toBuffer(url, {
    type: "png",
    width: 240,
    margin: 1,
    color: { dark: "#0F5132", light: "#FFFFFF" },
  });
}

function getVerificationUrl(token: string, origin?: string): string {
  const base =
    origin ||
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3000";
  return `${base}/verifikasi/${token}`;
}

async function embedImageFromUrl(
  pdfDoc: PDFDocument,
  url: string | null | undefined
): Promise<PDFImage | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length < 8) return null;

    // Detect PNG or JPEG from magic bytes
    if (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      return await pdfDoc.embedPng(buffer);
    }
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return await pdfDoc.embedJpg(buffer);
    }

    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("png")) {
      return await pdfDoc.embedPng(buffer);
    }
    return await pdfDoc.embedJpg(buffer);
  } catch {
    return null;
  }
}

async function drawLetterhead(
  pdfDoc: PDFDocument,
  page: PDFPage,
  cms: AllCmsSettings,
  fontBold: PDFFont,
  fontRegular: PDFFont
): Promise<number> {
  const { width, height } = page.getSize();
  const topY = height - 48;

  // Top emerald accent bar
  page.drawRectangle({
    x: 0,
    y: height - 10,
    width,
    height: 10,
    color: EMERALD,
  });

  const letterheadImg = await embedImageFromUrl(
    pdfDoc,
    cms.letterheadPdf.letterheadImageUrl
  );

  if (letterheadImg) {
    const maxW = width - 88;
    const maxH = 105;
    const scale = Math.min(maxW / letterheadImg.width, maxH / letterheadImg.height);
    const drawW = letterheadImg.width * scale;
    const drawH = letterheadImg.height * scale;
    const drawX = (width - drawW) / 2;
    const drawY = height - 22 - drawH;

    page.drawImage(letterheadImg, {
      x: drawX,
      y: drawY,
      width: drawW,
      height: drawH,
    });

    const dividerY = drawY - 8;
    page.drawLine({
      start: { x: 44, y: dividerY },
      end: { x: width - 44, y: dividerY },
      thickness: 1.2,
      color: EMERALD,
    });

    return dividerY - 22;
  }

  const line1 = sanitizePdfText(cms.letterheadPdf.headerLine1);
  const line2 = sanitizePdfText(cms.letterheadPdf.headerLine2);
  const address = sanitizePdfText(cms.letterheadPdf.headerAddress);

  const l1W = fontBold.widthOfTextAtSize(line1, 13);
  page.drawText(line1, {
    x: (width - l1W) / 2,
    y: topY,
    size: 13,
    font: fontBold,
    color: EMERALD,
  });

  const l2W = fontBold.widthOfTextAtSize(line2, 11);
  page.drawText(line2, {
    x: (width - l2W) / 2,
    y: topY - 17,
    size: 11,
    font: fontBold,
    color: CHARCOAL,
  });

  const addrW = fontRegular.widthOfTextAtSize(address, 9);
  page.drawText(address, {
    x: (width - addrW) / 2,
    y: topY - 32,
    size: 9,
    font: fontRegular,
    color: MUTED,
  });

  const dividerY = topY - 44;
  page.drawLine({
    start: { x: 44, y: dividerY },
    end: { x: width - 44, y: dividerY },
    thickness: 1.5,
    color: EMERALD,
  });
  page.drawLine({
    start: { x: 44, y: dividerY - 3 },
    end: { x: width - 44, y: dividerY - 3 },
    thickness: 0.5,
    color: EMERALD,
  });

  return dividerY - 24;
}

export async function generateBuktiPendaftaranPdf(params: {
  registration: Registration;
  academicYear: AcademicYear;
  uploadedDocTypes: DocType[];
  cms: AllCmsSettings;
  plainPin?: string | null;
  origin?: string;
}): Promise<Uint8Array> {
  const { registration, academicYear, uploadedDocTypes, cms, plainPin, origin } =
    params;

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const { width } = page.getSize();

  let y = await drawLetterhead(pdfDoc, page, cms, fontBold, fontRegular);

  const title = "BUKTI PENDAFTARAN SANTRI BARU";
  const titleW = fontBold.widthOfTextAtSize(title, 13);
  page.drawText(title, {
    x: (width - titleW) / 2,
    y,
    size: 13,
    font: fontBold,
    color: CHARCOAL,
  });

  const subtitle = sanitizePdfText(`Tahun Ajaran ${academicYear.label}`);
  const subW = fontRegular.widthOfTextAtSize(subtitle, 10);
  page.drawText(subtitle, {
    x: (width - subW) / 2,
    y: y - 16,
    size: 10,
    font: fontRegular,
    color: MUTED,
  });

  y -= 40;

  // Registration summary box
  const boxHeight = plainPin ? 74 : 54;
  page.drawRectangle({
    x: 44,
    y: y - boxHeight,
    width: width - 88,
    height: boxHeight,
    color: EMERALD_SOFT,
    borderColor: EMERALD,
    borderWidth: 1,
  });

  page.drawText("NOMOR REGISTRASI", {
    x: 58,
    y: y - 18,
    size: 8.5,
    font: fontBold,
    color: EMERALD,
  });
  page.drawText(sanitizePdfText(registration.regNumber), {
    x: 58,
    y: y - 36,
    size: 16,
    font: fontBold,
    color: CHARCOAL,
  });

  const statusText = STATUS_META[registration.status].label;
  page.drawText("STATUS PENDAFTARAN", {
    x: 340,
    y: y - 18,
    size: 8.5,
    font: fontBold,
    color: EMERALD,
  });
  page.drawText(sanitizePdfText(statusText), {
    x: 340,
    y: y - 35,
    size: 11.5,
    font: fontBold,
    color: registration.status === "DITERIMA" ? EMERALD : AMBER,
  });

  if (plainPin) {
    page.drawText(
      `PIN PORTAL SANTRI: ${sanitizePdfText(plainPin)} (Simpan rahasia untuk masuk ke Portal Santri)`,
      {
        x: 58,
        y: y - 58,
        size: 9.5,
        font: fontBold,
        color: AMBER,
      }
    );
  }

  y -= boxHeight + 24;

  // Section 1: Data Santri
  page.drawText("A. DATA CALON SANTRI", {
    x: 44,
    y,
    size: 10.5,
    font: fontBold,
    color: EMERALD,
  });
  y -= 18;

  const leftX = 48;
  const labelW = 148;
  const valueW = width - 96 - labelW;

  y = drawKeyValueRow(page, "Nama Lengkap", registration.fullName, leftX, y, labelW, valueW, fontRegular, fontBold);
  y = drawKeyValueRow(page, "Tingkatan Pendidikan", EDUCATION_LEVEL_LABELS[registration.educationLevel], leftX, y, labelW, valueW, fontRegular, fontBold);
  y = drawKeyValueRow(page, "Jenis Kelamin", GENDER_LABELS[registration.gender], leftX, y, labelW, valueW, fontRegular, fontBold);
  y = drawKeyValueRow(page, "NIK", registration.nik, leftX, y, labelW, valueW, fontRegular, fontBold);
  y = drawKeyValueRow(page, "Nomor KK", registration.kkNumber, leftX, y, labelW, valueW, fontRegular, fontBold);
  y = drawKeyValueRow(page, "NISN", registration.nisn || "-", leftX, y, labelW, valueW, fontRegular, fontBold);
  y = drawKeyValueRow(
    page,
    "Tempat, Tanggal Lahir",
    `${registration.birthPlace}, ${formatBirthDate(registration.birthDate)}`,
    leftX,
    y,
    labelW,
    valueW,
    fontRegular,
    fontBold
  );
  y = drawKeyValueRow(page, "Email", registration.email, leftX, y, labelW, valueW, fontRegular, fontBold);
  y = drawKeyValueRow(page, "No HP / WhatsApp", registration.phoneWa, leftX, y, labelW, valueW, fontRegular, fontBold);
  y = drawKeyValueRow(page, "Alamat Lengkap", registration.fullAddress, leftX, y, labelW, valueW, fontRegular, fontBold);
  y = drawKeyValueRow(
    page,
    "Waktu Pendaftaran",
    formatWibDateTime(registration.createdAt),
    leftX,
    y,
    labelW,
    valueW,
    fontRegular,
    fontBold
  );

  y -= 10;
  page.drawText("B. DATA ORANG TUA / WALI", {
    x: 44,
    y,
    size: 10.5,
    font: fontBold,
    color: EMERALD,
  });
  y -= 18;

  y = drawKeyValueRow(
    page,
    "Nama Ayah",
    `${registration.fatherName} (${registration.fatherJob})`,
    leftX,
    y,
    labelW,
    valueW,
    fontRegular,
    fontBold
  );
  y = drawKeyValueRow(
    page,
    "Nama Ibu",
    `${registration.motherName} (${registration.motherJob})`,
    leftX,
    y,
    labelW,
    valueW,
    fontRegular,
    fontBold
  );

  y -= 10;
  page.drawText("C. KELENGKAPAN BERKAS PENDUKUNG (OPSIONAL SAAT DAFTAR)", {
    x: 44,
    y,
    size: 10.5,
    font: fontBold,
    color: EMERALD,
  });
  y -= 18;

  const allDocTypes: DocType[] = ["PAS_FOTO", "KK", "AKTA_LAHIR", "IJAZAH_SKL"];
  for (const dt of allDocTypes) {
    const uploaded = uploadedDocTypes.includes(dt);
    y = drawKeyValueRow(
      page,
      DOC_TYPE_LABELS[dt],
      uploaded ? "Sudah Diunggah" : "Belum Diunggah (Dapat disusulkan di Portal Santri)",
      leftX,
      y,
      labelW,
      valueW,
      fontRegular,
      fontBold,
      9.5
    );
  }

  // Verification QR block at bottom
  const qrUrl = getVerificationUrl(registration.verificationToken, origin);
  const qrPng = await generateQrPngBytes(qrUrl);
  const qrImage = await pdfDoc.embedPng(qrPng);
  const footerY = 58;

  page.drawLine({
    start: { x: 44, y: footerY + 88 },
    end: { x: width - 44, y: footerY + 88 },
    thickness: 0.75,
    color: BORDER,
  });

  page.drawImage(qrImage, {
    x: 44,
    y: footerY,
    width: 76,
    height: 76,
  });

  page.drawText("VERIFIKASI KEASLIAN DOKUMEN", {
    x: 132,
    y: footerY + 60,
    size: 9.5,
    font: fontBold,
    color: EMERALD,
  });
  page.drawText(
    "Pindai kode QR di samping untuk memastikan keaslian bukti pendaftaran ini",
    {
      x: 132,
      y: footerY + 44,
      size: 8.5,
      font: fontRegular,
      color: MUTED,
    }
  );
  page.drawText(
    sanitizePdfText(`Dicetak pada ${formatWibDateTime(new Date())}`),
    {
      x: 132,
      y: footerY + 28,
      size: 8.5,
      font: fontRegular,
      color: MUTED,
    }
  );
  page.drawText(
    sanitizePdfText(`Kontak Panitia WA: +${cms.contactWa.whatsappNumber}`),
    {
      x: 132,
      y: footerY + 12,
      size: 8.5,
      font: fontBold,
      color: CHARCOAL,
    }
  );

  return pdfDoc.save();
}

export async function generateSuratDiterimaPdf(params: {
  registration: Registration;
  academicYear: AcademicYear;
  dormRoom: DormRoom | null;
  cms: AllCmsSettings;
  origin?: string;
}): Promise<Uint8Array> {
  const { registration, academicYear, dormRoom, cms, origin } = params;

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const { width } = page.getSize();

  let y = await drawLetterhead(pdfDoc, page, cms, fontBold, fontRegular);

  const title = "SURAT KETERANGAN DITERIMA";
  const titleW = fontBold.widthOfTextAtSize(title, 14);
  page.drawText(title, {
    x: (width - titleW) / 2,
    y,
    size: 14,
    font: fontBold,
    color: CHARCOAL,
  });

  const letterNum = sanitizePdfText(
    `Nomor: SK-PPDB/${academicYear.code}/${registration.regNumber}`
  );
  const numW = fontRegular.widthOfTextAtSize(letterNum, 10);
  page.drawText(letterNum, {
    x: (width - numW) / 2,
    y: y - 16,
    size: 10,
    font: fontRegular,
    color: MUTED,
  });

  y -= 48;

  const introLines = wrapText(
    `Panitia Penerimaan Santri Baru ${cms.siteIdentity.institutionName} Tahun Ajaran ${academicYear.label} menerangkan bahwa calon santri di bawah ini:`,
    fontRegular,
    10.5,
    width - 88
  );
  for (const line of introLines) {
    page.drawText(line, { x: 44, y, size: 10.5, font: fontRegular, color: CHARCOAL });
    y -= 16;
  }

  y -= 10;

  const leftX = 56;
  const labelW = 152;
  const valueW = width - 112 - labelW;

  y = drawKeyValueRow(page, "Nomor Registrasi", registration.regNumber, leftX, y, labelW, valueW, fontRegular, fontBold, 10.5);
  y = drawKeyValueRow(page, "Nama Lengkap", registration.fullName, leftX, y, labelW, valueW, fontRegular, fontBold, 10.5);
  y = drawKeyValueRow(page, "NIK", registration.nik, leftX, y, labelW, valueW, fontRegular, fontBold, 10.5);
  y = drawKeyValueRow(
    page,
    "Tempat, Tanggal Lahir",
    `${registration.birthPlace}, ${formatBirthDate(registration.birthDate)}`,
    leftX,
    y,
    labelW,
    valueW,
    fontRegular,
    fontBold,
    10.5
  );
  y = drawKeyValueRow(page, "Jenis Kelamin", GENDER_LABELS[registration.gender], leftX, y, labelW, valueW, fontRegular, fontBold, 10.5);
  y = drawKeyValueRow(page, "Tingkatan Pendidikan", EDUCATION_LEVEL_LABELS[registration.educationLevel], leftX, y, labelW, valueW, fontRegular, fontBold, 10.5);
  y = drawKeyValueRow(page, "Nama Orang Tua", `${registration.fatherName} / ${registration.motherName}`, leftX, y, labelW, valueW, fontRegular, fontBold, 10.5);

  if (dormRoom) {
    y = drawKeyValueRow(
      page,
      "Penempatan Asrama",
      `${dormRoom.dormName} - Kamar ${dormRoom.roomNumber}`,
      leftX,
      y,
      labelW,
      valueW,
      fontRegular,
      fontBold,
      10.5
    );
  }

  y -= 14;

  // Decision banner
  page.drawRectangle({
    x: 44,
    y: y - 42,
    width: width - 88,
    height: 42,
    color: EMERALD_SOFT,
    borderColor: EMERALD,
    borderWidth: 1.2,
  });
  const decision = "DINYATAKAN DITERIMA SEBAGAI SANTRI BARU";
  const decW = fontBold.widthOfTextAtSize(decision, 12);
  page.drawText(decision, {
    x: (width - decW) / 2,
    y: y - 26,
    size: 12,
    font: fontBold,
    color: EMERALD,
  });

  y -= 68;

  const closingLines = wrapText(
    `Demikian surat keterangan ini diterbitkan secara resmi untuk keperluan daftar ulang di sekretariat ${cms.siteIdentity.institutionName}. Harap membawa surat ini beserta berkas kependudukan asli saat jadwal kedatangan santri.`,
    fontRegular,
    10.5,
    width - 88
  );
  for (const line of closingLines) {
    page.drawText(line, { x: 44, y, size: 10.5, font: fontRegular, color: CHARCOAL });
    y -= 16;
  }

  // Signature + QR row
  const sigY = Math.min(y - 36, 220);
  const qrUrl = getVerificationUrl(registration.verificationToken, origin);
  const qrPng = await generateQrPngBytes(qrUrl);
  const qrImage = await pdfDoc.embedPng(qrPng);

  page.drawImage(qrImage, {
    x: 44,
    y: sigY - 82,
    width: 84,
    height: 84,
  });
  page.drawText("Pindai QR untuk verifikasi", {
    x: 44,
    y: sigY - 96,
    size: 8,
    font: fontRegular,
    color: MUTED,
  });

  const sigX = 330;
  page.drawText(
    sanitizePdfText(
      `${cms.letterheadPdf.cityName}, ${formatWibDate(registration.verifiedAt || new Date())}`
    ),
    {
      x: sigX,
      y: sigY,
      size: 10,
      font: fontRegular,
      color: CHARCOAL,
    }
  );
  page.drawText(sanitizePdfText(cms.letterheadPdf.signerTitle), {
    x: sigX,
    y: sigY - 16,
    size: 10,
    font: fontBold,
    color: CHARCOAL,
  });

  page.drawText(sanitizePdfText(cms.letterheadPdf.signerName), {
    x: sigX,
    y: sigY - 80,
    size: 10.5,
    font: fontBold,
    color: CHARCOAL,
  });
  if (cms.letterheadPdf.signerNip) {
    page.drawText(sanitizePdfText(`NIP/NIY: ${cms.letterheadPdf.signerNip}`), {
      x: sigX,
      y: sigY - 95,
      size: 9,
      font: fontRegular,
      color: MUTED,
    });
  }

  return pdfDoc.save();
}

export async function generateKartuSantriPdf(params: {
  registration: Registration;
  academicYear: AcademicYear;
  dormRoom: DormRoom | null;
  photoBytes: { buffer: Buffer; mimeType: string } | null;
  cms: AllCmsSettings;
  origin?: string;
}): Promise<Uint8Array> {
  const { registration, academicYear, dormRoom, photoBytes, cms, origin } =
    params;

  const pdfDoc = await PDFDocument.create();
  // Crisp landscape card dimensions (CR80 scaled cleanly at 3x: 360 x 228 pt)
  const cardW = 360;
  const cardH = 228;
  const page = pdfDoc.addPage([cardW, cardH]);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Card background
  page.drawRectangle({
    x: 0,
    y: 0,
    width: cardW,
    height: cardH,
    color: WHITE,
  });

  // Top emerald header
  page.drawRectangle({
    x: 0,
    y: cardH - 52,
    width: cardW,
    height: 52,
    color: EMERALD,
  });
  page.drawRectangle({
    x: 0,
    y: cardH - 55,
    width: cardW,
    height: 3,
    color: AMBER,
  });

  const cardLogoUrl = cms.letterheadPdf.cardLogoUrl || cms.siteIdentity.logoUrl;
  const cardLogoImg = await embedImageFromUrl(pdfDoc, cardLogoUrl);

  let headerTextX = 16;
  if (cardLogoImg) {
    const boxX = 14;
    const boxY = cardH - 44;
    const boxSize = 34;
    page.drawRectangle({
      x: boxX,
      y: boxY,
      width: boxSize,
      height: boxSize,
      color: WHITE,
    });
    const innerMax = 30;
    const scale = Math.min(
      innerMax / cardLogoImg.width,
      innerMax / cardLogoImg.height
    );
    const drawW = cardLogoImg.width * scale;
    const drawH = cardLogoImg.height * scale;
    page.drawImage(cardLogoImg, {
      x: boxX + (boxSize - drawW) / 2,
      y: boxY + (boxSize - drawH) / 2,
      width: drawW,
      height: drawH,
    });
    headerTextX = 56;
  }

  page.drawText(sanitizePdfText(cms.siteIdentity.institutionName.toUpperCase()), {
    x: headerTextX,
    y: cardH - 24,
    size: cardLogoImg ? 10.2 : 11,
    font: fontBold,
    color: WHITE,
  });
  page.drawText(
    sanitizePdfText(`KARTU SANTRI SEMENTARA • TA ${academicYear.label}`),
    {
      x: headerTextX,
      y: cardH - 40,
      size: 8.5,
      font: fontRegular,
      color: EMERALD_SOFT,
    }
  );

  // Photo box (left)
  const photoX = 16;
  const photoY = 58;
  const photoW = 76;
  const photoH = 98;

  page.drawRectangle({
    x: photoX,
    y: photoY,
    width: photoW,
    height: photoH,
    color: EMERALD_SOFT,
    borderColor: EMERALD,
    borderWidth: 1,
  });

  let photoEmbedded = false;
  if (photoBytes) {
    try {
      const img =
        photoBytes.mimeType === "image/png"
          ? await pdfDoc.embedPng(photoBytes.buffer)
          : await pdfDoc.embedJpg(photoBytes.buffer);
      page.drawImage(img, {
        x: photoX + 1,
        y: photoY + 1,
        width: photoW - 2,
        height: photoH - 2,
      });
      photoEmbedded = true;
    } catch {
      photoEmbedded = false;
    }
  }

  if (!photoEmbedded) {
    const initials = getInitials(registration.fullName);
    const initW = fontBold.widthOfTextAtSize(initials, 24);
    page.drawText(initials, {
      x: photoX + (photoW - initW) / 2,
      y: photoY + 40,
      size: 24,
      font: fontBold,
      color: EMERALD,
    });
  }

  // Details (middle)
  const infoX = 104;
  let infoY = cardH - 76;

  page.drawText("NOMOR REGISTRASI", {
    x: infoX,
    y: infoY,
    size: 7,
    font: fontBold,
    color: MUTED,
  });
  infoY -= 12;
  page.drawText(sanitizePdfText(registration.regNumber), {
    x: infoX,
    y: infoY,
    size: 11,
    font: fontBold,
    color: EMERALD,
  });

  infoY -= 18;
  page.drawText("NAMA SANTRI", {
    x: infoX,
    y: infoY,
    size: 7,
    font: fontBold,
    color: MUTED,
  });
  infoY -= 12;
  const nameLines = wrapText(registration.fullName, fontBold, 10, 170).slice(0, 2);
  for (const nl of nameLines) {
    page.drawText(nl, { x: infoX, y: infoY, size: 10, font: fontBold, color: CHARCOAL });
    infoY -= 12;
  }

  infoY -= 6;
  page.drawText(
    sanitizePdfText(
      `Jenjang: ${registration.educationLevel} • ${GENDER_LABELS[registration.gender]}`
    ),
    {
      x: infoX,
      y: infoY,
      size: 8.5,
      font: fontRegular,
      color: CHARCOAL,
    }
  );

  infoY -= 14;
  const dormText = dormRoom
    ? `${dormRoom.dormName} / Kamar ${dormRoom.roomNumber}`
    : "Kamar: Menunggu Penempatan";
  page.drawText(sanitizePdfText(dormText), {
    x: infoX,
    y: infoY,
    size: 8.5,
    font: fontBold,
    color: EMERALD,
  });

  // QR code (bottom right)
  const qrUrl = getVerificationUrl(registration.verificationToken, origin);
  const qrPng = await generateQrPngBytes(qrUrl);
  const qrImage = await pdfDoc.embedPng(qrPng);
  page.drawImage(qrImage, {
    x: cardW - 72,
    y: 52,
    width: 58,
    height: 58,
  });

  // Footer strip
  page.drawRectangle({
    x: 0,
    y: 0,
    width: cardW,
    height: 36,
    color: EMERALD_SOFT,
  });
  page.drawText(
    "Kartu ini berlaku sebagai identitas sementara santri baru sampai kartu resmi terbit.",
    {
      x: 16,
      y: 15,
      size: 7.2,
      font: fontRegular,
      color: EMERALD,
    }
  );

  return pdfDoc.save();
}

