import { Router, type Response } from "express";
import { pool } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import PDFDocument from "pdfkit";
import nodemailer from "nodemailer";

interface LineItem {
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

interface InvoiceRow {
  id: string;
  user_id: number;
  client_id: string;
  invoice_number: string;
  date: string;
  due_date: string | null;
  subtotal: string;
  tax_rate: string;
  tax_amount: string;
  discount: string;
  total: string;
  notes: string | null;
  status: string;
  line_items: LineItem[];
  sent_at: string | null;
  created_at: string;
  updated_at: string;
  client_name?: string;
  client_address?: string;
  client_phone?: string;
}

function getSmtpTransporter() {
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  return nodemailer.createTransport({
    host,
    port,
    secure: false,
    auth: { user, pass },
  });
}

function getSmtpFrom(): string {
  return process.env.SMTP_FROM || "noreply@example.com";
}

const invoicesRouter = Router();

invoicesRouter.get("/invoices/next-number", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      "SELECT COUNT(*) as count FROM invoices WHERE user_id = $1",
      [req.userId]
    );
    const count = parseInt(result.rows[0].count) + 1;
    const number = `INV-${count.toString().padStart(4, "0")}`;
    res.json({ success: true, invoiceNumber: number });
  } catch {
    res.status(500).json({ success: false, error: "Failed to generate invoice number" });
  }
});

invoicesRouter.get("/invoices", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT i.*, c.name as client_name FROM invoices i 
       LEFT JOIN clients c ON i.client_id = c.id 
       WHERE i.user_id = $1 ORDER BY i.created_at DESC`,
      [req.userId]
    );
    res.json({ success: true, invoices: result.rows });
  } catch {
    res.status(500).json({ success: false, error: "Failed to fetch invoices" });
  }
});

invoicesRouter.get("/invoices/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT i.*, c.name as client_name, c.address as client_address, c.phone as client_phone 
       FROM invoices i LEFT JOIN clients c ON i.client_id = c.id 
       WHERE i.id = $1 AND i.user_id = $2`,
      [req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: "Invoice not found" });
      return;
    }
    res.json({ success: true, invoice: result.rows[0] });
  } catch {
    res.status(500).json({ success: false, error: "Failed to fetch invoice" });
  }
});

invoicesRouter.post("/invoices", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { client_id, invoice_number, date, due_date, subtotal, tax_rate, tax_amount, discount, total, notes, line_items } = req.body as {
      client_id: string;
      invoice_number: string;
      date: string;
      due_date?: string;
      subtotal?: number;
      tax_rate?: number;
      tax_amount?: number;
      discount?: number;
      total?: number;
      notes?: string;
      line_items?: LineItem[];
    };

    if (!client_id || !invoice_number || !date) {
      res.status(400).json({ success: false, error: "client_id, invoice_number, and date are required" });
      return;
    }

    const clientCheck = await pool.query("SELECT id FROM clients WHERE id = $1 AND user_id = $2", [client_id, req.userId]);
    if (clientCheck.rows.length === 0) {
      res.status(400).json({ success: false, error: "Client not found" });
      return;
    }

    const result = await pool.query(
      `INSERT INTO invoices (user_id, client_id, invoice_number, date, due_date, subtotal, tax_rate, tax_amount, discount, total, notes, line_items)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [req.userId, client_id, invoice_number, date, due_date || null, subtotal || 0, tax_rate || 0, tax_amount || 0, discount || 0, total || 0, notes || null, JSON.stringify(line_items || [])]
    );
    res.status(201).json({ success: true, invoice: result.rows[0] });
  } catch {
    res.status(500).json({ success: false, error: "Failed to create invoice" });
  }
});

invoicesRouter.put("/invoices/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { status, sent_at } = req.body as { status?: string; sent_at?: string };
    const result = await pool.query(
      `UPDATE invoices SET status = COALESCE($1, status), sent_at = COALESCE($2, sent_at), updated_at = now()
       WHERE id = $3 AND user_id = $4 RETURNING *`,
      [status, sent_at, req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: "Invoice not found" });
      return;
    }
    res.json({ success: true, invoice: result.rows[0] });
  } catch {
    res.status(500).json({ success: false, error: "Failed to update invoice" });
  }
});

function generateInvoicePdf(invoice: InvoiceRow): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: "A4" });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const primary = "#0d9488";

    doc.fontSize(24).fillColor(primary).text("INVOICE", 50, 50);
    doc.fontSize(10).fillColor("#666666").text(`Invoice #: ${invoice.invoice_number}`, 50, 80);
    const dateStr = new Date(invoice.date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    doc.text(`Date: ${dateStr}`, 50, 95);
    if (invoice.due_date) {
      const dueDateStr = new Date(invoice.due_date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
      doc.text(`Due Date: ${dueDateStr}`, 50, 110);
    }

    doc.moveDown(2);
    doc.fontSize(10).fillColor("#999999").text("BILL TO", 50);
    doc.fontSize(12).fillColor("#333333").text(invoice.client_name || "Client", 50);
    if (invoice.client_address) doc.fontSize(10).fillColor("#666666").text(invoice.client_address, 50);
    if (invoice.client_phone) doc.fontSize(10).fillColor("#666666").text(invoice.client_phone, 50);

    doc.moveDown(2);

    const tableTop = doc.y;
    const colX = [50, 280, 360, 440, 510];
    doc.fontSize(9).fillColor("#333333");
    doc.text("Description", colX[0], tableTop);
    doc.text("Qty", colX[1], tableTop, { width: 60, align: "right" });
    doc.text("Rate", colX[2], tableTop, { width: 60, align: "right" });
    doc.text("Amount", colX[3], tableTop, { width: 80, align: "right" });
    doc.moveTo(50, tableTop + 15).lineTo(530, tableTop + 15).strokeColor("#e5e7eb").stroke();

    let y = tableTop + 25;
    const lineItems: LineItem[] = Array.isArray(invoice.line_items) ? invoice.line_items : [];
    for (const item of lineItems) {
      doc.fontSize(9).fillColor("#333333").text(item.description || "", colX[0], y, { width: 220 });
      doc.text(String(item.quantity || 0), colX[1], y, { width: 60, align: "right" });
      doc.text(`$${Number(item.rate || 0).toFixed(2)}`, colX[2], y, { width: 60, align: "right" });
      doc.text(`$${Number(item.amount || 0).toFixed(2)}`, colX[3], y, { width: 80, align: "right" });
      y += 20;
    }

    doc.moveTo(50, y).lineTo(530, y).strokeColor("#e5e7eb").stroke();
    y += 15;

    doc.fontSize(10).fillColor("#666666").text("Subtotal:", 380, y, { width: 70, align: "right" });
    doc.fillColor("#333333").text(`$${Number(invoice.subtotal || 0).toFixed(2)}`, 460, y, { width: 70, align: "right" });
    y += 18;

    if (Number(invoice.tax_amount) > 0) {
      doc.fillColor("#666666").text(`Tax (${Number(invoice.tax_rate)}%):`, 380, y, { width: 70, align: "right" });
      doc.fillColor("#333333").text(`$${Number(invoice.tax_amount).toFixed(2)}`, 460, y, { width: 70, align: "right" });
      y += 18;
    }

    if (Number(invoice.discount) > 0) {
      doc.fillColor("#666666").text("Discount:", 380, y, { width: 70, align: "right" });
      doc.fillColor("#22c55e").text(`-$${Number(invoice.discount).toFixed(2)}`, 460, y, { width: 70, align: "right" });
      y += 18;
    }

    y += 5;
    doc.moveTo(380, y).lineTo(530, y).strokeColor("#e5e7eb").stroke();
    y += 10;
    doc.fontSize(14).fillColor(primary).text("Total:", 380, y, { width: 70, align: "right" });
    doc.text(`$${Number(invoice.total || 0).toFixed(2)}`, 460, y, { width: 70, align: "right" });

    if (invoice.notes) {
      y += 40;
      doc.fontSize(10).fillColor("#333333").text("Notes:", 50, y);
      doc.fontSize(9).fillColor("#666666").text(invoice.notes, 50, y + 15, { width: 480 });
    }

    doc.end();
  });
}

invoicesRouter.post("/invoices/:id/send", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { to } = req.body as { to: string };
    if (!to || typeof to !== "string" || !to.includes("@")) {
      res.status(400).json({ success: false, error: "Valid email address is required" });
      return;
    }

    const result = await pool.query(
      `SELECT i.*, c.name as client_name, c.address as client_address, c.phone as client_phone 
       FROM invoices i LEFT JOIN clients c ON i.client_id = c.id 
       WHERE i.id = $1 AND i.user_id = $2`,
      [req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: "Invoice not found" });
      return;
    }

    const invoice = result.rows[0] as InvoiceRow;
    const pdfBuffer = await generateInvoicePdf(invoice);

    const transporter = getSmtpTransporter();
    const dateStr = new Date(invoice.date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    await transporter.sendMail({
      from: getSmtpFrom(),
      to,
      subject: `Invoice ${invoice.invoice_number} - $${Number(invoice.total).toFixed(2)}`,
      html: `
        <div style="font-family: sans-serif; color: #333;">
          <h2 style="color: #0d9488;">Invoice ${invoice.invoice_number}</h2>
          <p>Date: ${dateStr}</p>
          <p><strong>Amount Due: $${Number(invoice.total).toFixed(2)}</strong></p>
          <p>Please find the invoice attached as a PDF.</p>
        </div>
      `,
      attachments: [{
        filename: `${invoice.invoice_number}.pdf`,
        content: pdfBuffer,
        contentType: "application/pdf",
      }],
    });

    await pool.query(
      "UPDATE invoices SET status = 'sent', sent_at = now(), updated_at = now() WHERE id = $1 AND user_id = $2",
      [req.params.id, req.userId]
    );

    res.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[INVOICE SEND] Failed:", message);
    res.status(500).json({ success: false, error: "Failed to send invoice" });
  }
});

invoicesRouter.delete("/invoices/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      "DELETE FROM invoices WHERE id = $1 AND user_id = $2 RETURNING id",
      [req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: "Invoice not found" });
      return;
    }
    res.json({ success: true });
  } catch {
    res.status(500).json({ success: false, error: "Failed to delete invoice" });
  }
});

export default invoicesRouter;
