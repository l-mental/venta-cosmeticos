import { jsPDF } from 'jspdf';
import { formatBs } from './currency';
import type { Product, Quote, Sale, SaleType } from '../types/cosmetics';

const SALE_TYPE_LABEL: Record<SaleType, string> = {
  retail: 'Mostrador Retail',
  wholesale: 'Mayorista / Salón',
  reservation: 'Reserva / Seña',
  online: 'Pedido Online / WhatsApp',
};

function drawBrandHeader(doc: jsPDF, docTitle: string, folio: string, dateText: string) {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Deep aubergine-charcoal top bar
  doc.setFillColor(27, 20, 30);
  doc.rect(0, 0, pageWidth, 34, 'F');

  // Mulberry accent stripe
  doc.setFillColor(157, 23, 77);
  doc.rect(0, 34, pageWidth, 2.2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.text('MAISON VELOUR', 14, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(244, 205, 222);
  doc.text('COSMÉTICA PROFESIONAL & DERMOCUIDADO · BOLIVIA', 14, 22);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text(docTitle, pageWidth - 14, 14, { align: 'right' });

  doc.setFont('courier', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(251, 207, 232);
  doc.text(folio, pageWidth - 14, 21, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(220, 214, 225);
  doc.text(dateText, pageWidth - 14, 27, { align: 'right' });
}

function drawFooter(doc: jsPDF, pageNum: number) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setDrawColor(234, 230, 238);
  doc.line(14, pageHeight - 16, pageWidth - 14, pageHeight - 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(120, 110, 130);
  doc.text(
    'Maison Velour S.R.L. · Precios expresados en Bolivianos (Bs) · Documento emitido electrónicamente',
    14,
    pageHeight - 10
  );
  doc.text(`Pág. ${pageNum}`, pageWidth - 14, pageHeight - 10, { align: 'right' });
}

export function generateSalePdf(sale: Sale): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  drawBrandHeader(
    doc,
    'COMPROBANTE DE VENTA',
    sale.folio,
    new Date(sale.createdAt).toLocaleString('es-BO')
  );

  // Client & Operation Metadata Box
  doc.setFillColor(250, 249, 251);
  doc.setDrawColor(234, 230, 238);
  doc.roundedRect(14, 43, pageWidth - 28, 28, 3, 3, 'FD');

  doc.setTextColor(94, 84, 102);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('DATOS DEL CLIENTE', 19, 50);
  doc.text('DETALLES DE OPERACIÓN', pageWidth / 2 + 4, 50);

  doc.setTextColor(27, 20, 30);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(sale.clientName, 19, 56);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(70, 62, 78);
  doc.text(`Canal: ${SALE_TYPE_LABEL[sale.saleType]}`, 19, 62);
  doc.text(`Sucursal: ${sale.branch}`, 19, 67);

  doc.text(`Asesor: ${sale.sellerName}`, pageWidth / 2 + 4, 56);
  doc.text(`Método de Pago: ${sale.paymentMethod}`, pageWidth / 2 + 4, 62);
  const statusLabel =
    sale.status === 'completed'
      ? 'Estado: Pagado Completo'
      : sale.status === 'pending_balance'
        ? 'Estado: Saldo Pendiente'
        : 'Estado: Anulada';
  doc.text(statusLabel, pageWidth / 2 + 4, 67);

  // Table Header
  let y = 80;
  doc.setFillColor(244, 240, 246);
  doc.rect(14, y, pageWidth - 28, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(94, 84, 102);
  doc.text('SKU / PRODUCTO Y TONO', 17, y + 5.5);
  doc.text('CANT.', 128, y + 5.5, { align: 'right' });
  doc.text('P. UNIT', 158, y + 5.5, { align: 'right' });
  doc.text('SUBTOTAL', pageWidth - 17, y + 5.5, { align: 'right' });

  y += 12;
  let pageCount = 1;

  for (const item of sale.items) {
    if (y > 245) {
      drawFooter(doc, pageCount);
      doc.addPage();
      pageCount += 1;
      y = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(27, 20, 30);
    const nameLines = doc.splitTextToSize(item.name, 95) as string[];
    doc.text(nameLines, 17, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 90, 110);
    doc.text(`${item.sku} · ${item.shadeOrVariant}`, 17, y + nameLines.length * 4.2 + 0.5);

    doc.setFont('courier', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(27, 20, 30);
    doc.text(String(item.quantity), 128, y + 1, { align: 'right' });
    doc.text(formatBs(item.unitPrice), 158, y + 1, { align: 'right' });

    doc.setFont('courier', 'bold');
    doc.text(formatBs(item.subtotal), pageWidth - 17, y + 1, { align: 'right' });

    const rowHeight = Math.max(11, nameLines.length * 4.2 + 7);
    doc.setDrawColor(238, 234, 242);
    doc.line(14, y + rowHeight - 2, pageWidth - 14, y + rowHeight - 2);
    y += rowHeight + 1;
  }

  // Totals Summary Box
  y += 4;
  if (y > 235) {
    drawFooter(doc, pageCount);
    doc.addPage();
    pageCount += 1;
    y = 22;
  }

  const summaryX = pageWidth - 88;
  doc.setFillColor(250, 249, 251);
  doc.setDrawColor(234, 230, 238);
  doc.roundedRect(summaryX, y, 74, sale.balanceDue > 0 ? 38 : 30, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(94, 84, 102);
  doc.text('Subtotal:', summaryX + 4, y + 7);
  doc.setFont('courier', 'normal');
  doc.setTextColor(27, 20, 30);
  doc.text(formatBs(sale.subtotal), pageWidth - 17, y + 7, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(157, 23, 77);
  doc.text(`Descuento (${sale.discountPct}%):`, summaryX + 4, y + 13);
  doc.setFont('courier', 'normal');
  doc.text(`-${formatBs(sale.discountAmount)}`, pageWidth - 17, y + 13, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(27, 20, 30);
  doc.text('TOTAL:', summaryX + 4, y + 21);
  doc.setFont('courier', 'bold');
  doc.setTextColor(157, 23, 77);
  doc.text(formatBs(sale.total), pageWidth - 17, y + 21, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(21, 128, 61);
  doc.text('Monto Abonado:', summaryX + 4, y + 27);
  doc.setFont('courier', 'bold');
  doc.text(formatBs(sale.amountPaid), pageWidth - 17, y + 27, { align: 'right' });

  if (sale.balanceDue > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(180, 83, 9);
    doc.text('Saldo Pendiente:', summaryX + 4, y + 33.5);
    doc.setFont('courier', 'bold');
    doc.text(formatBs(sale.balanceDue), pageWidth - 17, y + 33.5, { align: 'right' });
  }

  if (sale.notes) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(94, 84, 102);
    doc.text(`Nota: ${sale.notes}`, 14, y + 8, { maxWidth: 96 });
  }

  drawFooter(doc, pageCount);
  doc.save(`${sale.folio}_Comprobante_Maison_Velour.pdf`);
}

export function generateQuotePdf(quote: Quote): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  drawBrandHeader(
    doc,
    'INFORME DE COTIZACIÓN',
    quote.folio,
    `Emisión: ${new Date(quote.createdAt).toLocaleDateString('es-BO')}`
  );

  doc.setFillColor(253, 242, 247);
  doc.setDrawColor(243, 209, 224);
  doc.roundedRect(14, 43, pageWidth - 28, 28, 3, 3, 'FD');

  doc.setTextColor(157, 23, 77);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('PREPARADO PARA', 19, 50);
  doc.text('CONDICIONES DE PROFORMA', pageWidth / 2 + 4, 50);

  doc.setTextColor(27, 20, 30);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(quote.clientName, 19, 56);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(70, 62, 78);
  doc.text(quote.clientPhone ? `WhatsApp: ${quote.clientPhone}` : 'Sin teléfono registrado', 19, 62);
  doc.text(`Tarifa: ${SALE_TYPE_LABEL[quote.saleType]}`, 19, 67);

  doc.text(`Válida hasta: ${new Date(quote.validUntil).toLocaleDateString('es-BO')}`, pageWidth / 2 + 4, 56);
  doc.text(`Sucursal: ${quote.branch}`, pageWidth / 2 + 4, 62);
  doc.text(`Asesora: ${quote.sellerName}`, pageWidth / 2 + 4, 67);

  let y = 80;
  doc.setFillColor(244, 240, 246);
  doc.rect(14, y, pageWidth - 28, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(94, 84, 102);
  doc.text('DETALLE DEL PRODUCTO COSMÉTICO', 17, y + 5.5);
  doc.text('CANT.', 128, y + 5.5, { align: 'right' });
  doc.text('P. UNIT', 158, y + 5.5, { align: 'right' });
  doc.text('SUBTOTAL', pageWidth - 17, y + 5.5, { align: 'right' });

  y += 12;
  let pageCount = 1;

  for (const item of quote.items) {
    if (y > 245) {
      drawFooter(doc, pageCount);
      doc.addPage();
      pageCount += 1;
      y = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(27, 20, 30);
    const nameLines = doc.splitTextToSize(item.name, 95) as string[];
    doc.text(nameLines, 17, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 90, 110);
    doc.text(`${item.sku} · ${item.shadeOrVariant}`, 17, y + nameLines.length * 4.2 + 0.5);

    doc.setFont('courier', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(27, 20, 30);
    doc.text(String(item.quantity), 128, y + 1, { align: 'right' });
    doc.text(formatBs(item.unitPrice), 158, y + 1, { align: 'right' });

    doc.setFont('courier', 'bold');
    doc.text(formatBs(item.subtotal), pageWidth - 17, y + 1, { align: 'right' });

    const rowHeight = Math.max(11, nameLines.length * 4.2 + 7);
    doc.setDrawColor(238, 234, 242);
    doc.line(14, y + rowHeight - 2, pageWidth - 14, y + rowHeight - 2);
    y += rowHeight + 1;
  }

  y += 4;
  if (y > 235) {
    drawFooter(doc, pageCount);
    doc.addPage();
    pageCount += 1;
    y = 22;
  }

  const summaryX = pageWidth - 88;
  doc.setFillColor(250, 249, 251);
  doc.setDrawColor(234, 230, 238);
  doc.roundedRect(summaryX, y, 74, 26, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(94, 84, 102);
  doc.text('Subtotal:', summaryX + 4, y + 7);
  doc.setFont('courier', 'normal');
  doc.setTextColor(27, 20, 30);
  doc.text(formatBs(quote.subtotal), pageWidth - 17, y + 7, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(157, 23, 77);
  doc.text(`Descuento (${quote.discountPct}%):`, summaryX + 4, y + 13);
  doc.setFont('courier', 'normal');
  doc.text(`-${formatBs(quote.discountAmount)}`, pageWidth - 17, y + 13, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(27, 20, 30);
  doc.text('TOTAL COTIZADO:', summaryX + 4, y + 21);
  doc.setFont('courier', 'bold');
  doc.setTextColor(157, 23, 77);
  doc.text(formatBs(quote.total), pageWidth - 17, y + 21, { align: 'right' });

  if (quote.notes) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(94, 84, 102);
    doc.text(`Observaciones: ${quote.notes}`, 14, y + 8, { maxWidth: 96 });
  }

  drawFooter(doc, pageCount);
  doc.save(`${quote.folio}_Proforma_Maison_Velour.pdf`);
}

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const targetW = 480;
        const targetH = 360;
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FAF9FB';
        ctx.fillRect(0, 0, targetW, targetH);

        const imgRatio = img.width / img.height;
        const boxRatio = targetW / targetH;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (imgRatio > boxRatio) {
          sw = img.height * boxRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / boxRatio;
          sy = (img.height - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export interface CatalogPdfOptions {
  products: Product[];
  discountPct: number;
  clientName?: string;
  promoTitle: string;
  priceMode: 'retail' | 'wholesale';
}

export async function generateCatalogPromoPdf(options: CatalogPdfOptions): Promise<void> {
  const { products, discountPct, clientName, promoTitle, priceMode } = options;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  drawBrandHeader(
    doc,
    discountPct > 0 ? `CATÁLOGO ${discountPct}% DESCUENTO` : 'CATÁLOGO COSMÉTICO OFICIAL',
    priceMode === 'wholesale' ? 'TARIFA SALÓN' : 'TARIFA RETAIL',
    new Date().toLocaleDateString('es-BO')
  );

  // Promotional Greeting Strip
  doc.setFillColor(253, 242, 247);
  doc.setDrawColor(243, 209, 224);
  doc.roundedRect(14, 41, pageWidth - 28, 17, 2.5, 2.5, 'FD');

  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(157, 23, 77);
  doc.text(promoTitle || 'Selección Exclusiva Maison Velour', 18, 48.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(70, 62, 78);
  const subLine = clientName
    ? `Preparado especialmente para ${clientName} · ${discountPct > 0 ? `Beneficio activo del ${discountPct}% en precios seleccionados` : 'Colección vigente en Bolivianos (Bs)'}`
    : `${discountPct > 0 ? `Beneficio exclusivo del ${discountPct}% sobre precios de lista` : 'Colección vigente en Bolivianos (Bs)'}`;
  doc.text(subLine, 18, 54.5);

  // Preload images in parallel
  const loadedImages = await Promise.all(
    products.map((p) => (p.imageUrl ? loadImageAsDataUrl(p.imageUrl) : Promise.resolve(null)))
  );

  const cardW = (pageWidth - 34) / 2;
  const cardH = 82;
  let y = 64;
  let pageCount = 1;

  for (let i = 0; i < products.length; i += 2) {
    if (y + cardH > 276) {
      drawFooter(doc, pageCount);
      doc.addPage();
      pageCount += 1;
      y = 18;
    }

    for (let col = 0; col < 2; col += 1) {
      const idx = i + col;
      if (idx >= products.length) break;
      const p = products[idx];
      const imgData = loadedImages[idx];
      const x = 14 + col * (cardW + 6);

      // Card container
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(234, 230, 238);
      doc.roundedRect(x, y, cardW, cardH, 3, 3, 'FD');

      // Image Box (4:3)
      const imgBoxW = cardW - 6;
      const imgBoxH = 44;
      if (imgData) {
        doc.addImage(imgData, 'JPEG', x + 3, y + 3, imgBoxW, imgBoxH);
      } else {
        doc.setFillColor(244, 240, 246);
        doc.roundedRect(x + 3, y + 3, imgBoxW, imgBoxH, 2, 2, 'F');
        doc.setFont('times', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(157, 23, 77);
        doc.text(p.brand, x + cardW / 2, y + 26, { align: 'center' });
      }

      if (discountPct > 0) {
        doc.setFillColor(157, 23, 77);
        doc.roundedRect(x + cardW - 22, y + 5, 17, 6.5, 1.5, 1.5, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(255, 255, 255);
        doc.text(`-${discountPct}%`, x + cardW - 13.5, y + 9.4, { align: 'center' });
      }

      // Product metadata
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(157, 23, 77);
      doc.text(`${p.brand} · ${p.category.toUpperCase()}`, x + 4, y + 52.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(27, 20, 30);
      const titleLines = doc.splitTextToSize(p.name, cardW - 8) as string[];
      doc.text(titleLines.slice(0, 2), x + 4, y + 57.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(94, 84, 102);
      const shadeText = doc.splitTextToSize(p.shadeOrVariant, cardW - 8) as string[];
      doc.text(shadeText[0] || '', x + 4, y + 66.5);

      // Pricing in Bolivianos
      const basePrice = priceMode === 'wholesale' ? p.wholesalePrice : p.retailPrice;
      const finalPrice = basePrice * (1 - discountPct / 100);

      doc.setDrawColor(238, 234, 242);
      doc.line(x + 4, y + 70.5, x + cardW - 4, y + 70.5);

      if (discountPct > 0) {
        doc.setFont('courier', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(140, 130, 150);
        const origText = formatBs(basePrice);
        doc.text(origText, x + 4, y + 77);
        const origW = doc.getTextWidth(origText);
        doc.line(x + 4, y + 76, x + 4 + origW, y + 76);

        doc.setFont('courier', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(157, 23, 77);
        doc.text(formatBs(finalPrice), x + cardW - 4, y + 77.5, { align: 'right' });
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(94, 84, 102);
        doc.text(`SKU: ${p.sku}`, x + 4, y + 77);

        doc.setFont('courier', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(27, 20, 30);
        doc.text(formatBs(basePrice), x + cardW - 4, y + 77.5, { align: 'right' });
      }
    }

    y += cardH + 6;
  }

  drawFooter(doc, pageCount);
  const tag = discountPct > 0 ? `${discountPct}dto` : 'Oficial';
  doc.save(`Catalogo_Maison_Velour_${tag}.pdf`);
}
