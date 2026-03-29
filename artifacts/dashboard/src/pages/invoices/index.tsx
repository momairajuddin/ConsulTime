import { useInvoices, useDeleteInvoice } from "@/hooks/use-invoices";
import { format, parseISO } from "date-fns";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ReceiptText, Plus, Search, FileText, Trash2, Loader2, Send } from "lucide-react";
import { Link } from "wouter";

export default function Invoices() {
  const { data: invoices, isLoading } = useInvoices();
  const deleteInvoice = useDeleteInvoice();

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this invoice?")) {
      deleteInvoice.mutate(id);
    }
  };

  const getStatusBadge = (status: string) => {
    switch(status) {
      case 'sent': return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-200 border-none shadow-none">Sent</Badge>;
      case 'paid': return <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-200 border-none shadow-none">Paid</Badge>;
      default: return <Badge className="bg-slate-100 text-slate-700 hover:bg-slate-200 border-none shadow-none">Draft</Badge>;
    }
  };

  if (isLoading) {
    return <div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold">Invoices</h1>
          <p className="text-muted-foreground mt-1">Manage and send your professional bills</p>
        </div>

        <Link href="/invoices/new">
          <Button className="rounded-xl shadow-lg shadow-primary/20 gap-2">
            <Plus className="h-4 w-4" /> Create Invoice
          </Button>
        </Link>
      </div>

      <Card className="rounded-2xl border-none shadow-sm overflow-hidden bg-card">
        {invoices?.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center text-muted-foreground">
            <ReceiptText className="h-16 w-16 mb-4 opacity-20" />
            <h3 className="text-lg font-medium text-foreground mb-1">No invoices yet</h3>
            <p className="text-sm">Create your first invoice to get paid.</p>
            <Link href="/invoices/new">
              <Button variant="outline" className="mt-6 rounded-xl">
                Create Invoice
              </Button>
            </Link>
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="border-none">
                <TableHead className="font-semibold text-foreground/80">Invoice</TableHead>
                <TableHead className="font-semibold text-foreground/80">Client</TableHead>
                <TableHead className="font-semibold text-foreground/80">Date</TableHead>
                <TableHead className="font-semibold text-foreground/80">Status</TableHead>
                <TableHead className="font-semibold text-foreground/80 text-right">Amount</TableHead>
                <TableHead className="font-semibold text-foreground/80 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices?.map((invoice) => (
                <TableRow key={invoice.id} className="group border-b border-border/50 hover:bg-muted/30 transition-colors">
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-primary opacity-70" />
                      {invoice.invoice_number}
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">
                    {invoice.client_name}
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      {format(parseISO(invoice.date), 'MMM dd, yyyy')}
                    </div>
                    {invoice.due_date && (
                      <div className="text-xs text-muted-foreground mt-0.5">
                        Due: {format(parseISO(invoice.due_date), 'MMM dd')}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    {getStatusBadge(invoice.status)}
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    ${Number(invoice.total).toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Link href={`/invoices/${invoice.id}`}>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-primary">
                          <Send className="h-4 w-4" />
                        </Button>
                      </Link>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(invoice.id)} className="h-8 w-8 text-muted-foreground hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
