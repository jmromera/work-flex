import PDFDocument from 'pdfkit';
import type { Factura } from '../pago.repository.js';

const euros = (n: number) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n);
const fecha = (d: Date) =>
  new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', dateStyle: 'long' }).format(d);

const ESPRESSO = '#2B1D14';
const CAFE = '#6F4E37';
const SUAVE = '#6B5647';
const LINEA = '#E6D8C6';

/**
 * Factura.generarPDF() del diagrama: se genera al vuelo y nunca se guarda en disco
 * (el disco de Render se borra en cada reinicio). Importes con IVA desglosado (21 %).
 */
export function facturaPdf(f: Factura): Promise<Buffer> {
  return new Promise((resolver, rechazar) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 56,
      info: { Title: `Factura ${f.numero}`, Author: 'WorkFlex' },
    });
    const trozos: Buffer[] = [];
    doc.on('data', (t: Buffer) => trozos.push(t));
    doc.on('end', () => resolver(Buffer.concat(trozos)));
    doc.on('error', rechazar);

    const ancho = doc.page.width - 112;

    // Cabecera
    doc.fillColor(ESPRESSO).font('Times-Bold').fontSize(26).text('WorkFlex', 56, 56);
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(SUAVE)
      .text('WorkFlex Coworking S.L. · CIF B00000000 (demo)', 56, 88)
      .text('hola@work-flex.es · work-flex.es');
    doc
      .font('Helvetica-Bold')
      .fontSize(18)
      .fillColor(CAFE)
      .text('FACTURA', 56, 56, { width: ancho, align: 'right' });
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor(ESPRESSO)
      .text(f.numero, 56, 80, { width: ancho, align: 'right' })
      .text(fecha(f.fechaEmision), { width: ancho, align: 'right' });

    // Cliente
    doc
      .moveTo(56, 130)
      .lineTo(56 + ancho, 130)
      .strokeColor(LINEA)
      .stroke();
    doc.font('Helvetica-Bold').fontSize(9).fillColor(SUAVE).text('FACTURAR A', 56, 145);
    doc
      .font('Helvetica')
      .fontSize(11)
      .fillColor(ESPRESSO)
      .text(f.cliente.empresa ?? f.cliente.nombre, 56, 160);
    if (f.cliente.empresa) doc.fontSize(10).text(`A la atención de ${f.cliente.nombre}`);
    if (f.cliente.nif) doc.fontSize(10).text(`NIF: ${f.cliente.nif}`);
    if (f.cliente.direccionFacturacion)
      doc.fontSize(10).text(f.cliente.direccionFacturacion, { width: 300 });
    doc.fontSize(10).fillColor(SUAVE).text(f.cliente.email);

    // Líneas (Factura compuesta de LineaFactura)
    let y = 260;
    doc.font('Helvetica-Bold').fontSize(9).fillColor(SUAVE);
    doc
      .text('CONCEPTO', 56, y)
      .text('CANT.', 360, y, { width: 50, align: 'right' })
      .text('PRECIO', 420, y, { width: 60, align: 'right' })
      .text('IMPORTE', 56, y, { width: ancho, align: 'right' });
    y += 16;
    doc
      .moveTo(56, y)
      .lineTo(56 + ancho, y)
      .strokeColor(LINEA)
      .stroke();
    y += 10;
    doc.font('Helvetica').fontSize(10).fillColor(ESPRESSO);
    for (const l of f.lineas) {
      doc.text(l.concepto, 56, y, { width: 290 });
      doc.text(String(l.cantidad), 360, y, { width: 50, align: 'right' });
      doc.text(euros(l.precioUnitario), 420, y, { width: 60, align: 'right' });
      doc.text(euros(l.cantidad * l.precioUnitario), 56, y, { width: ancho, align: 'right' });
      y += Math.max(22, doc.heightOfString(l.concepto, { width: 290 }) + 8);
    }

    // Totales
    y += 10;
    doc
      .moveTo(330, y)
      .lineTo(56 + ancho, y)
      .strokeColor(LINEA)
      .stroke();
    y += 12;
    const fila = (etiqueta: string, valor: string, negrita = false) => {
      doc
        .font(negrita ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(negrita ? 12 : 10)
        .fillColor(negrita ? ESPRESSO : SUAVE);
      doc.text(etiqueta, 330, y).text(valor, 56, y, { width: ancho, align: 'right' });
      y += negrita ? 22 : 18;
    };
    fila('Base imponible', euros(f.baseImponible));
    fila('IVA (21 %)', euros(f.iva));
    fila('Total', euros(f.total), true);

    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor(SUAVE)
      .text(
        'Documento generado por la demo académica de WorkFlex. Sin validez fiscal.',
        56,
        doc.page.height - 80,
        { width: ancho, align: 'center' },
      );
    doc.end();
  });
}
