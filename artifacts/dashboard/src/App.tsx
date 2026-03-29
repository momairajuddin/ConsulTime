import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { setAuthExpiredHandler } from "@/lib/api-client";
import NotFound from "@/pages/not-found";

import { AppLayout } from "@/components/layout/AppLayout";
import Login from "@/pages/auth/Login";
import Register from "@/pages/auth/Register";
import Dashboard from "@/pages/Dashboard";
import Clients from "@/pages/Clients";
import Services from "@/pages/Services";
import TimeEntries from "@/pages/TimeEntries";
import Invoices from "@/pages/invoices";
import CreateInvoice from "@/pages/invoices/Create";
import InvoicePreview from "@/pages/invoices/Preview";

const queryClient = new QueryClient();

setAuthExpiredHandler(() => {
  queryClient.setQueryData(["/api/auth/me"], null);
  queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
});

// Protected route wrapper
function Protected({ component: Component }: { component: any }) {
  // Real auth logic is handled inside AppLayout (redirects to /login if 401)
  // For standard protected pages, we wrap them in AppLayout
  return (
    <AppLayout>
      <Component />
    </AppLayout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      
      <Route path="/">
        <Protected component={Dashboard} />
      </Route>
      <Route path="/clients">
        <Protected component={Clients} />
      </Route>
      <Route path="/services">
        <Protected component={Services} />
      </Route>
      <Route path="/time-entries">
        <Protected component={TimeEntries} />
      </Route>
      <Route path="/invoices">
        <Protected component={Invoices} />
      </Route>
      <Route path="/invoices/new">
        <Protected component={CreateInvoice} />
      </Route>
      <Route path="/invoices/:id">
        <Protected component={InvoicePreview} />
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
