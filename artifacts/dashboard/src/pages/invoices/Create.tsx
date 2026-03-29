import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useClients } from "@/hooks/use-clients";
import { useTimeEntries } from "@/hooks/use-time-entries";
import { useNextInvoiceNumber, useCreateInvoice } from "@/hooks/use-invoices";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2, ArrowLeft, Loader2, Wand2 } from "lucide-react";
import { Link } from "wouter";

interface LineItem {
  id: string;
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

export default function CreateInvoice() {
  const [, setLocation] = useLocation();
  const { data: clients, isLoading: clientsLoading } = useClients();
  const { data: nextNumber } = useNextInvoiceNumber();
  const createInvoice = useCreateInvoice();

  const [clientId, setClientId] = useState<string>("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  
  const [taxRate, setTaxRate] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [items, setItems] = useState<LineItem[]>([
    { id: '1', description: 'Consulting Services', quantity: 1, rate: 100, amount: 100 }
  ]);

  // For auto-population
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const { data: timeEntries, refetch: fetchEntries } = useTimeEntries({
    client_id: clientId || undefined,
    start_date: startDate ? new Date(startDate).toISOString() : undefined,
    end_date: endDate ? new Date(endDate).toISOString() : undefined,
  });

  useEffect(() => {
    if (nextNumber && !invoiceNumber) {
      setInvoiceNumber(nextNumber);
    }
  }, [nextNumber, invoiceNumber]);

  const handleAddItem = () => {
    setItems([...items, { id: Math.random().toString(), description: '', quantity: 1, rate: 0, amount: 0 }]);
  };

  const handleRemoveItem = (id: string) => {
    setItems(items.filter(item => item.id !== id));
  };

  const handleItemChange = (id: string, field: keyof LineItem, value: string | number) => {
    setItems(items.map(item => {
      if (item.id === id) {
        const updated = { ...item, [field]: value };
        if (field === 'quantity' || field === 'rate') {
          updated.amount = Number(updated.quantity) * Number(updated.rate);
        }
        return updated;
      }
      return item;
    }));
  };

  const handlePopulateFromEntries = async () => {
    if (!clientId) return alert("Select a client first");
    const { data } = await fetchEntries();
    if (data && data.length > 0) {
      const newItems = data.map(entry => ({
        id: entry.id,
        description: `${entry.service_name || 'Work'} - ${format(new Date(entry.start_time), 'MMM dd')} ${entry.notes ? `(${entry.notes})` : ''}`,
        quantity: Number((entry.duration_minutes / 60).toFixed(2)),
        rate: Number(entry.total_amount) / (entry.duration_minutes / 60) || 100, // approximate rate
        amount: Number(entry.total_amount)
      }));
      setItems(newItems);
    } else {
      alert("No time entries found for this range.");
    }
  };

  // Calculations
  const subtotal = items.reduce((sum, item) => sum + item.amount, 0);
  const taxAmount = subtotal * (taxRate / 100);
  const total = subtotal + taxAmount - discount;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) return alert("Client is required");
    
    createInvoice.mutate({
      client_id: clientId,
      invoice_number: invoiceNumber,
      date: new Date(date).toISOString(),
      due_date: dueDate ? new Date(dueDate).toISOString() : undefined,
      subtotal,
      tax_rate: taxRate,
      tax_amount: taxAmount,
      discount,
      total,
      notes,
      line_items: items.map(({ id, ...rest }) => rest)
    }, {
      onSuccess: (data) => {
        // Assume API returns { success, invoice }
        setLocation(`/invoices/${(data as any).invoice.id}`);
      }
    });
  };

  if (clientsLoading) return <div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-20 animate-in fade-in duration-500">
      <div className="flex items-center gap-4">
        <Link href="/invoices">
          <Button variant="ghost" size="icon" className="rounded-full hover:bg-muted">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-display font-bold">New Invoice</h1>
          <p className="text-muted-foreground mt-1">Draft a professional invoice</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        <Card className="rounded-2xl border-none shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Invoice Details</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>Select Client</Label>
              <Select value={clientId} onValueChange={setClientId} required>
                <SelectTrigger className="rounded-xl h-11">
                  <SelectValue placeholder="Choose a client..." />
                </SelectTrigger>
                <SelectContent>
                  {clients?.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label>Invoice Number</Label>
              <Input 
                value={invoiceNumber} 
                onChange={e => setInvoiceNumber(e.target.value)} 
                required 
                className="rounded-xl h-11 font-mono" 
              />
            </div>

            <div className="space-y-2">
              <Label>Issue Date</Label>
              <Input 
                type="date" 
                value={date} 
                onChange={e => setDate(e.target.value)} 
                required 
                className="rounded-xl h-11" 
              />
            </div>

            <div className="space-y-2">
              <Label>Due Date (Optional)</Label>
              <Input 
                type="date" 
                value={dueDate} 
                onChange={e => setDueDate(e.target.value)} 
                className="rounded-xl h-11" 
              />
            </div>
          </CardContent>
        </Card>

        {/* Auto populate section */}
        <Card className="rounded-2xl border border-primary/20 shadow-sm bg-primary/5">
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row items-end gap-4">
              <div className="flex-1 w-full space-y-2">
                <Label className="text-primary/80">From Date</Label>
                <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="rounded-xl h-10 border-primary/20 bg-background" />
              </div>
              <div className="flex-1 w-full space-y-2">
                <Label className="text-primary/80">To Date</Label>
                <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="rounded-xl h-10 border-primary/20 bg-background" />
              </div>
              <Button type="button" onClick={handlePopulateFromEntries} className="rounded-xl h-10 gap-2 shrink-0">
                <Wand2 className="h-4 w-4" /> Auto-fill from Time Entries
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-none shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Line Items</CardTitle>
            <Button type="button" variant="outline" size="sm" onClick={handleAddItem} className="rounded-lg gap-1.5">
              <Plus className="h-3.5 w-3.5" /> Add Row
            </Button>
          </CardHeader>
          <CardContent>
            <div className="border rounded-xl overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-none">
                    <TableHead className="w-[45%]">Description</TableHead>
                    <TableHead className="w-[15%]">Qty/Hrs</TableHead>
                    <TableHead className="w-[15%]">Rate</TableHead>
                    <TableHead className="w-[15%]">Amount</TableHead>
                    <TableHead className="w-[10%]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id} className="border-b">
                      <TableCell>
                        <Input 
                          value={item.description} 
                          onChange={e => handleItemChange(item.id, 'description', e.target.value)} 
                          className="h-9 border-transparent hover:border-input focus:border-primary bg-transparent" 
                          placeholder="Item description" 
                          required
                        />
                      </TableCell>
                      <TableCell>
                        <Input 
                          type="number" 
                          step="0.01"
                          value={item.quantity} 
                          onChange={e => handleItemChange(item.id, 'quantity', parseFloat(e.target.value) || 0)} 
                          className="h-9 border-transparent hover:border-input focus:border-primary bg-transparent" 
                        />
                      </TableCell>
                      <TableCell>
                        <Input 
                          type="number" 
                          step="0.01"
                          value={item.rate} 
                          onChange={e => handleItemChange(item.id, 'rate', parseFloat(e.target.value) || 0)} 
                          className="h-9 border-transparent hover:border-input focus:border-primary bg-transparent" 
                        />
                      </TableCell>
                      <TableCell className="font-medium text-right pr-4">
                        ${item.amount.toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button type="button" variant="ghost" size="icon" onClick={() => handleRemoveItem(item.id)} className="h-8 w-8 text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            
            <div className="flex flex-col md:flex-row justify-between items-start mt-8 gap-8">
              <div className="w-full md:w-1/2 space-y-2">
                <Label>Notes for Client</Label>
                <Textarea 
                  value={notes} 
                  onChange={e => setNotes(e.target.value)} 
                  className="rounded-xl min-h-[100px] resize-none" 
                  placeholder="Thank you for your business..."
                />
              </div>

              <div className="w-full md:w-[300px] space-y-4">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-medium">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Label className="text-muted-foreground whitespace-nowrap">Tax (%)</Label>
                  <Input type="number" step="0.1" value={taxRate} onChange={e => setTaxRate(parseFloat(e.target.value) || 0)} className="h-8 text-right rounded-lg" />
                </div>
                <div className="flex items-center gap-2 border-b pb-4">
                  <Label className="text-muted-foreground whitespace-nowrap">Discount ($)</Label>
                  <Input type="number" step="0.01" value={discount} onChange={e => setDiscount(parseFloat(e.target.value) || 0)} className="h-8 text-right rounded-lg" />
                </div>
                <div className="flex justify-between items-center text-xl font-bold pt-2">
                  <span>Total</span>
                  <span className="text-primary">${total.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end pt-4 pb-12">
          <Button type="submit" disabled={createInvoice.isPending} className="h-12 px-8 rounded-xl text-base shadow-lg shadow-primary/20">
            {createInvoice.isPending ? "Saving..." : "Save Invoice"}
          </Button>
        </div>
      </form>
    </div>
  );
}
