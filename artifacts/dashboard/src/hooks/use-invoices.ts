import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchApi, type Invoice } from "@/lib/api-client";
import { useToast } from "@/hooks/use-toast";

export function useInvoices() {
  return useQuery({
    queryKey: ["/api/invoices"],
    queryFn: async () => {
      const data = await fetchApi("/invoices");
      return data.invoices as Invoice[];
    },
  });
}

export function useInvoice(id: string) {
  return useQuery({
    queryKey: ["/api/invoices", id],
    queryFn: async () => {
      const data = await fetchApi(`/invoices/${id}`);
      return data.invoice as Invoice;
    },
    enabled: !!id,
  });
}

export function useNextInvoiceNumber() {
  return useQuery({
    queryKey: ["/api/invoices/next-number"],
    queryFn: async () => {
      const data = await fetchApi("/invoices/next-number");
      return data.invoiceNumber as string;
    },
  });
}

export function useCreateInvoice() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (invoice: Partial<Invoice>) => {
      return fetchApi("/invoices", {
        method: "POST",
        body: JSON.stringify(invoice),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      toast({ title: "Invoice created successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to create invoice", description: error.message, variant: "destructive" });
    },
  });
}

export function useUpdateInvoiceStatus() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, status, sent_at }: { id: string; status: string; sent_at?: string }) => {
      return fetchApi(`/invoices/${id}`, {
        method: "PUT",
        body: JSON.stringify({ status, sent_at }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      toast({ title: "Invoice updated" });
    },
  });
}

export function useDeleteInvoice() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      return fetchApi(`/invoices/${id}`, { method: "DELETE" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      toast({ title: "Invoice deleted" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to delete invoice", description: error.message, variant: "destructive" });
    },
  });
}

export function useSendEmail() {
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (payload: { to: string; subject: string; html: string }) => {
      return fetchApi("/send-email", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      toast({ title: "Email sent successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to send email", description: error.message, variant: "destructive" });
    },
  });
}
