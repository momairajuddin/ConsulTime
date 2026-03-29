import { Router, type Request, type Response } from "express";
import nodemailer from "nodemailer";

const emailRouter = Router();

const smtpHost = process.env.SMTP_HOST;
const smtpPort = parseInt(process.env.SMTP_PORT || "587", 10);
const smtpUser = process.env.SMTP_USER;
const smtpPass = process.env.SMTP_PASS;
const smtpFrom = process.env.SMTP_FROM || "noreply@example.com";

if (!smtpHost || !smtpUser || !smtpPass) {
  console.warn("[EMAIL] Missing SMTP env vars (SMTP_HOST, SMTP_USER, SMTP_PASS). Email sending will fail.");
}

const transporter = nodemailer.createTransport({
  host: smtpHost,
  port: smtpPort,
  secure: false,
  auth: {
    user: smtpUser,
    pass: smtpPass,
  },
});

transporter.verify((error) => {
  if (error) {
    console.error("[EMAIL] SMTP connection error:", error.message);
  } else {
    console.log("[EMAIL] SMTP server is ready to send emails");
  }
});

const MAX_ATTACHMENT_SIZE = 20 * 1024 * 1024;

emailRouter.post("/send-email", async (req: Request, res: Response) => {
  try {
    const { to, subject, text, html, attachment } = req.body;

    if (!to || !subject) {
      res.status(400).json({ success: false, error: "Missing required fields: to, subject" });
      return;
    }

    if (typeof to !== "string" || !to.includes("@")) {
      res.status(400).json({ success: false, error: "Invalid email address" });
      return;
    }

    console.log(`[EMAIL] Sending email to: ${to}, subject: ${subject}`);

    const mailOptions: nodemailer.SendMailOptions = {
      from: smtpFrom,
      to,
      subject,
      text: text || "",
    };

    if (html) {
      mailOptions.html = html;
    }

    if (attachment) {
      if (!attachment.content || !attachment.filename) {
        res.status(400).json({ success: false, error: "Attachment requires 'filename' and 'content' (base64)" });
        return;
      }

      if (typeof attachment.content !== "string" || typeof attachment.filename !== "string") {
        res.status(400).json({ success: false, error: "Attachment 'filename' and 'content' must be strings" });
        return;
      }

      const decodedSize = Math.ceil(attachment.content.length * 0.75);
      if (decodedSize > MAX_ATTACHMENT_SIZE) {
        res.status(400).json({ success: false, error: "Attachment exceeds maximum size (20MB)" });
        return;
      }

      console.log(`[EMAIL] Attachment: ${attachment.filename} (base64, ~${Math.round(decodedSize / 1024)}KB)`);

      mailOptions.attachments = [
        {
          filename: attachment.filename,
          content: Buffer.from(attachment.content, "base64"),
          contentType: attachment.contentType || "application/octet-stream",
        },
      ];
    }

    const info = await transporter.sendMail(mailOptions);
    console.log(`[EMAIL] Sent successfully. Message ID: ${info.messageId}`);

    res.json({
      success: true,
      messageId: info.messageId,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[EMAIL] Failed to send:", message);
    res.status(500).json({
      success: false,
      error: "Failed to send email. Please check SMTP configuration.",
    });
  }
});

export default emailRouter;
