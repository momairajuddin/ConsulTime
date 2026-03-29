import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchApi, type Client } from "@/lib/api-client";
import { useToast } from "@/hooks/use-toast";

export function useClients() {
  return useQuery({
    queryKey: ["/api/clients"],
    queryFn: async () => {
      const data = await fetchApi("/clients");
      return data.clients as Client[];
    },
  });
}

export function useCreateClient() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (client: Partial<Client>) => {
      return fetchApi("/clients", {
        method: "POST",
        body: JSON.stringify(client),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      toast({ title: "Client created successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to create client", description: error.message, variant: "destructive" });
    },
  });
}

export function useUpdateClient() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...client }: Partial<Client> & { id: string }) => {
      return fetchApi(`/clients/${id}`, {
        method: "PUT",
        body: JSON.stringify(client),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      toast({ title: "Client updated successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update client", description: error.message, variant: "destructive" });
    },
  });
}

export function useDeleteClient() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      return fetchApi(`/clients/${id}`, { method: "DELETE" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      toast({ title: "Client deleted" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to delete client", description: error.message, variant: "destructive" });
    },
  });
}
