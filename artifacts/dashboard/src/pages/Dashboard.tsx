import { useClients } from "@/hooks/use-clients";
import { useTimeEntries } from "@/hooks/use-time-entries";
import { useInvoices } from "@/hooks/use-invoices";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { format, subDays, startOfMonth, endOfMonth, parseISO } from "date-fns";
import { 
  Users, 
  Clock, 
  Wallet, 
  ReceiptText,
  ArrowUpRight,
  Loader2
} from "lucide-react";
import { Link } from "wouter";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export default function Dashboard() {
  const { data: clients, isLoading: clientsLoading } = useClients();
  const { data: entries, isLoading: entriesLoading } = useTimeEntries();
  const { data: invoices, isLoading: invoicesLoading } = useInvoices();

  if (clientsLoading || entriesLoading || invoicesLoading) {
    return <div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  // Calculate stats
  const totalClients = clients?.length || 0;
  const totalEntries = entries?.length || 0;
  
  const totalHours = entries?.reduce((acc, entry) => acc + (entry.duration_minutes / 60), 0) || 0;
  const totalEarned = invoices?.filter(i => i.status !== 'draft').reduce((acc, inv) => acc + Number(inv.total), 0) || 0;

  // Prepare chart data (last 14 days of time entries)
  const chartData = Array.from({ length: 14 }).map((_, i) => {
    const d = subDays(new Date(), 13 - i);
    const dateStr = format(d, 'yyyy-MM-dd');
    const dayEntries = entries?.filter(e => e.start_time.startsWith(dateStr)) || [];
    const hours = dayEntries.reduce((acc, e) => acc + (e.duration_minutes / 60), 0);
    return {
      date: format(d, 'MMM dd'),
      hours: Number(hours.toFixed(1))
    };
  });

  const recentEntries = entries?.slice(0, 5) || [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-display font-bold">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Overview of your freelance business</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="rounded-2xl border-none shadow-sm bg-card hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Earned</CardTitle>
            <div className="h-10 w-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
              <Wallet className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-display">${totalEarned.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            <p className="text-xs text-muted-foreground mt-1 font-medium">From sent & paid invoices</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-none shadow-sm bg-card hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Hours Tracked</CardTitle>
            <div className="h-10 w-10 bg-accent rounded-xl flex items-center justify-center text-accent-foreground">
              <Clock className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-display">{totalHours.toFixed(1)}</div>
            <p className="text-xs text-muted-foreground mt-1 font-medium">Total billable hours</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-none shadow-sm bg-card hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Clients</CardTitle>
            <div className="h-10 w-10 bg-blue-500/10 rounded-xl flex items-center justify-center text-blue-600 dark:text-blue-400">
              <Users className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-display">{totalClients}</div>
            <p className="text-xs text-muted-foreground mt-1 font-medium">Manage in clients tab</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-none shadow-sm bg-card hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Invoices</CardTitle>
            <div className="h-10 w-10 bg-amber-500/10 rounded-xl flex items-center justify-center text-amber-600 dark:text-amber-400">
              <ReceiptText className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-display">{invoices?.length || 0}</div>
            <p className="text-xs text-muted-foreground mt-1 font-medium">Total generated invoices</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2 rounded-2xl border-none shadow-sm">
          <CardHeader>
            <CardTitle>Hours Over Time</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorHours" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                    cursor={{ stroke: 'hsl(var(--muted))', strokeWidth: 2 }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="hours" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={3}
                    fillOpacity={1} 
                    fill="url(#colorHours)" 
                    activeDot={{ r: 6, fill: "hsl(var(--primary))", stroke: "#fff", strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-none shadow-sm flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Activity</CardTitle>
            <Link href="/time-entries" className="text-sm font-medium text-primary hover:text-primary/80 flex items-center gap-1">
              View all <ArrowUpRight className="h-4 w-4" />
            </Link>
          </CardHeader>
          <CardContent className="flex-1">
            {recentEntries.length > 0 ? (
              <div className="space-y-6">
                {recentEntries.map((entry) => (
                  <div key={entry.id} className="flex items-start gap-4">
                    <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center shrink-0">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{entry.client_name}</p>
                      <p className="text-xs text-muted-foreground truncate">{entry.service_name || "Uncategorized"}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-medium text-foreground">
                        {(entry.duration_minutes / 60).toFixed(1)}h
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {format(parseISO(entry.start_time), 'MMM d')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-muted-foreground">
                <Clock className="h-12 w-12 mb-3 opacity-20" />
                <p className="text-sm">No recent time entries.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
