// This component acts as both the Preview and "Send" dialog page
import { useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useInvoice, useSendEmail, useUpdateInvoiceStatus } from "@/hooks/use-invoices";
import { format, parseISO } from "date-fns";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ArrowLeft, Send, Printer, Loader2, FileCheck2 } from "lucide-react";
import { Link } from "wouter";

export default function InvoicePreview() {
  const [, params] = useRoute("/invoices/:id");
  const [, setLocation] = useLocation();
  const id = params?.id || "";
  
  const { data: invoice, isLoading } = useInvoice(id);
  const sendEmail = useSendEmail();
  const updateStatus = useUpdateInvoiceStatus();

  const [isEmailOpen, setIsEmailOpen] = useState(false);
  const [emailTo, setEmailTo] = useState("");
  
  if (isLoading) {
    return <div className="flex h-[80vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  if (!invoice) return <div>Invoice not found</div>;

  const handlePrint = () => {
    window.print();
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Generate simple HTML version of the invoice
    const html = `
      <div style="font-family: sans-serif; max-w: 600px; margin: 0 auto; color: #333;">
        <div style="border-bottom: 2px solid #0d9488; padding-bottom: 20px; margin-bottom: 20px;">
          <h1 style="color: #0d9488; margin: 0;">INVOICE ${invoice.invoice_number}</h1>
          <p style="color: #666;">Date: ${format(parseISO(invoice.date), 'MMM dd, yyyy')}</p>
        </div>
        
        <div style="margin-bottom: 30px;">
          <h3 style="margin-bottom: 5px;">Bill To:</h3>
          <p style="margin: 0; font-weight: bold;">${invoice.client_name}</p>
          ${invoice.client_address ? `<p style="margin: 0; color: #666;">${invoice.client_address}</p>` : ''}
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px;">
          <thead>
            <tr style="background-color: #f3f4f6; text-align: left;">
              <th style="padding: 10px; border-bottom: 1px solid #e5e7eb;">Description</th>
              <th style="padding: 10px; border-bottom: 1px solid #e5e7eb; text-align: right;">Qty</th>
              <th style="padding: 10px; border-bottom: 1px solid #e5e7eb; text-align: right;">Rate</th>
              <th style="padding: 10px; border-bottom: 1px solid #e5e7eb; text-align: right;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${invoice.line_items.map(item => `
              <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${item.description}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; text-align: right;">${item.quantity}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${Number(item.rate).toFixed(2)}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${Number(item.amount).toFixed(2)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div style="width: 100%; text-align: right;">
          <p>Subtotal: $${Number(invoice.subtotal).toFixed(2)}</p>
          ${Number(invoice.tax_amount) > 0 ? `<p>Tax: $${Number(invoice.tax_amount).toFixed(2)}</p>` : ''}
          ${Number(invoice.discount) > 0 ? `<p>Discount: -$${Number(invoice.discount).toFixed(2)}</p>` : ''}
          <h2 style="color: #0d9488;">Total: $${Number(invoice.total).toFixed(2)}</h2>
        </div>
      </div>
    `;

    sendEmail.mutate({
      to: emailTo,
      subject: `Invoice ${invoice.invoice_number} from TimeTracker`,
      html
    }, {
      onSuccess: () => {
        setIsEmailOpen(false);
        updateStatus.mutate({ id: invoice.id, status: 'sent', sent_at: new Date().toISOString() });
      }
    });
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-20 animate-in fade-in duration-500">
      <div className="flex items-center justify-between print:hidden">
        <Link href="/invoices">
          <Button variant="ghost" className="gap-2 -ml-4 hover:bg-transparent hover:text-primary">
            <ArrowLeft className="h-4 w-4" /> Back to Invoices
          </Button>
        </Link>
        <div className="flex gap-3">
          <Button variant="outline" onClick={handlePrint} className="gap-2 rounded-xl">
            <Printer className="h-4 w-4" /> Print
          </Button>
          <Button onClick={() => setIsEmailOpen(true)} className="gap-2 rounded-xl shadow-lg shadow-primary/20">
            <Send className="h-4 w-4" /> Send to Client
          </Button>
        </div>
      </div>

      <Card className="p-10 md:p-14 bg-white text-slate-900 border-none shadow-xl rounded-2xl print:shadow-none print:p-0">
        {/* INVOICE HEADER */}
        <div className="flex justify-between items-start mb-16">
          <div>
            <div className="flex items-center gap-3 text-primary mb-6">
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <FileCheck2 className="h-6 w-6" />
              </div>
              <h1 className="text-3xl font-display font-bold">INVOICE</h1>
            </div>
            <div className="text-sm text-slate-500 space-y-1">
              <p><span className="font-medium text-slate-700">Invoice Number:</span> {invoice.invoice_number}</p>
              <p><span className="font-medium text-slate-700">Date Issued:</span> {format(parseISO(invoice.date), 'MMMM dd, yyyy')}</p>
              {invoice.due_date && <p><span className="font-medium text-slate-700">Due Date:</span> {format(parseISO(invoice.due_date), 'MMMM dd, yyyy')}</p>}
            </div>
          </div>
          <div className="text-right">
            <h2 className="text-xl font-bold text-slate-800 mb-1">Your Company</h2>
            <p className="text-sm text-slate-500">Freelance Professional</p>
          </div>
        </div>

        {/* BILL TO */}
        <div className="mb-12">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Bill To</h3>
          <p className="text-lg font-semibold text-slate-800">{invoice.client_name}</p>
          {invoice.client_address && <p className="text-slate-600 whitespace-pre-wrap text-sm mt-1">{invoice.client_address}</p>}
          {invoice.client_phone && <p className="text-slate-600 text-sm mt-1">{invoice.client_phone}</p>}
        </div>

        {/* LINE ITEMS */}
        <div className="mb-12 border rounded-xl overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-700 border-b">
              <tr>
                <th className="py-3 px-4 font-semibold">Description</th>
                <th className="py-3 px-4 font-semibold text-right">Qty/Hrs</th>
                <th className="py-3 px-4 font-semibold text-right">Rate</th>
                <th className="py-3 px-4 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {invoice.line_items.map((item, i) => (
                <tr key={i}>
                  <td className="py-4 px-4 text-slate-800">{item.description}</td>
                  <td className="py-4 px-4 text-right text-slate-600">{item.quantity}</td>
                  <td className="py-4 px-4 text-right text-slate-600">${Number(item.rate).toFixed(2)}</td>
                  <td className="py-4 px-4 text-right font-medium text-slate-800">${Number(item.amount).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* TOTALS */}
        <div className="flex justify-end mb-12">
          <div className="w-72 space-y-3">
            <div className="flex justify-between text-sm text-slate-600 px-4">
              <span>Subtotal</span>
              <span>${Number(invoice.subtotal).toFixed(2)}</span>
            </div>
            {Number(invoice.tax_amount) > 0 && (
              <div className="flex justify-between text-sm text-slate-600 px-4">
                <span>Tax ({Number(invoice.tax_rate)}%)</span>
                <span>${Number(invoice.tax_amount).toFixed(2)}</span>
              </div>
            )}
            {Number(invoice.discount) > 0 && (
              <div className="flex justify-between text-sm text-slate-600 px-4">
                <span>Discount</span>
                <span className="text-emerald-600">-${Number(invoice.discount).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-xl font-bold text-slate-900 border-t border-slate-200 pt-4 px-4">
              <span>Total</span>
              <span className="text-primary">${Number(invoice.total).toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* NOTES */}
        {invoice.notes && (
          <div className="pt-8 border-t text-sm text-slate-600">
            <h4 className="font-semibold text-slate-800 mb-2">Notes</h4>
            <p className="whitespace-pre-wrap">{invoice.notes}</p>
          </div>
        )}
      </Card>

      <Dialog open={isEmailOpen} onOpenChange={setIsEmailOpen}>
        <DialogContent className="sm:max-w-[425px] rounded-2xl">
          <DialogHeader>
            <DialogTitle>Send Invoice via Email</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSendEmail} className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label>Client Email Address</Label>
              <Input 
                type="email" 
                required 
                value={emailTo}
                onChange={e => setEmailTo(e.target.value)}
                placeholder="client@company.com"
                className="rounded-lg"
              />
            </div>
            <DialogFooter className="mt-6">
              <Button type="submit" disabled={sendEmail.isPending} className="w-full rounded-xl">
                {sendEmail.isPending ? "Sending..." : "Send Invoice"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
