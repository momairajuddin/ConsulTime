import { useState } from "react";
import { useTimeEntries, useDeleteTimeEntry } from "@/hooks/use-time-entries";
import { useClients } from "@/hooks/use-clients";
import { format, parseISO } from "date-fns";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Clock, Trash2, Loader2, Calendar, Search } from "lucide-react";

export default function TimeEntries() {
  const [clientId, setClientId] = useState<string>("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const { data: clients } = useClients();
  const { data: entries, isLoading } = useTimeEntries({
    client_id: clientId !== "all" ? clientId : undefined,
    start_date: startDate ? new Date(startDate).toISOString() : undefined,
    end_date: endDate ? new Date(endDate).toISOString() : undefined,
  });
  
  const deleteEntry = useDeleteTimeEntry();

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this time entry?")) {
      deleteEntry.mutate(id);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-display font-bold">Time Entries</h1>
        <p className="text-muted-foreground mt-1">Review and filter your tracked sessions</p>
      </div>

      <Card className="p-4 rounded-2xl border-none shadow-sm flex flex-col md:flex-row gap-4 items-end md:items-center bg-card">
        <div className="flex-1 w-full space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground ml-1">Filter by Client</label>
          <Select value={clientId} onValueChange={setClientId}>
            <SelectTrigger className="rounded-xl h-10 bg-muted/50 border-transparent focus:ring-primary/20">
              <SelectValue placeholder="All Clients" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Clients</SelectItem>
              {clients?.map(c => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-full md:w-auto space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground ml-1">Start Date</label>
          <Input 
            type="date" 
            value={startDate} 
            onChange={(e) => setStartDate(e.target.value)} 
            className="rounded-xl h-10 bg-muted/50 border-transparent" 
          />
        </div>
        <div className="w-full md:w-auto space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground ml-1">End Date</label>
          <Input 
            type="date" 
            value={endDate} 
            onChange={(e) => setEndDate(e.target.value)} 
            className="rounded-xl h-10 bg-muted/50 border-transparent" 
          />
        </div>
        <div className="w-full md:w-auto">
          <Button 
            variant="outline" 
            className="w-full h-10 rounded-xl hover:bg-muted"
            onClick={() => { setClientId("all"); setStartDate(""); setEndDate(""); }}
          >
            Clear
          </Button>
        </div>
      </Card>

      <Card className="rounded-2xl border-none shadow-sm overflow-hidden bg-card">
        {isLoading ? (
          <div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : entries?.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center text-muted-foreground">
            <Search className="h-12 w-12 mb-4 opacity-20" />
            <h3 className="text-lg font-medium text-foreground mb-1">No entries found</h3>
            <p className="text-sm">Try adjusting your filters.</p>
          </div>
        ) : (
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="border-none">
                <TableHead className="font-semibold text-foreground/80">Date</TableHead>
                <TableHead className="font-semibold text-foreground/80">Client / Service</TableHead>
                <TableHead className="font-semibold text-foreground/80">Duration</TableHead>
                <TableHead className="font-semibold text-foreground/80 text-right">Amount</TableHead>
                <TableHead className="font-semibold text-foreground/80 w-0"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries?.map((entry) => (
                <TableRow key={entry.id} className="group border-b border-border/50 hover:bg-muted/30 transition-colors">
                  <TableCell>
                    <div className="flex items-center gap-2 text-sm">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">{format(parseISO(entry.start_time), 'MMM dd, yyyy')}</span>
                    </div>
                    <div className="text-xs text-muted-foreground ml-6 mt-0.5">
                      {format(parseISO(entry.start_time), 'h:mm a')}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{entry.client_name}</div>
                    <div className="text-xs text-muted-foreground">{entry.service_name || "Custom work"}</div>
                    {entry.notes && (
                      <div className="text-xs text-muted-foreground mt-1 truncate max-w-[200px] italic">
                        "{entry.notes}"
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 font-medium">
                      <Clock className="h-3.5 w-3.5 text-primary" />
                      {(entry.duration_minutes / 60).toFixed(2)} hrs
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {entry.billable_minutes}m billable
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="font-semibold">${Number(entry.total_amount).toFixed(2)}</div>
                    {(Number(entry.expenses) > 0 || Number(entry.travel_time_minutes) > 0) && (
                      <div className="text-[10px] text-muted-foreground mt-0.5">
                        Includes extras
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      onClick={() => handleDelete(entry.id)} 
                      className="h-8 w-8 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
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
