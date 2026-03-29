import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchApi, type TimeEntry } from "@/lib/api-client";
import { useToast } from "@/hooks/use-toast";

export function useTimeEntries(filters?: { client_id?: string; start_date?: string; end_date?: string }) {
  return useQuery({
    queryKey: ["/api/time-entries", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.client_id) params.append("client_id", filters.client_id);
      if (filters?.start_date) params.append("start_date", filters.start_date);
      if (filters?.end_date) params.append("end_date", filters.end_date);
      
      const queryStr = params.toString() ? `?${params.toString()}` : "";
      const data = await fetchApi(`/time-entries${queryStr}`);
      return data.timeEntries as TimeEntry[];
    },
  });
}

export function useDeleteTimeEntry() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      return fetchApi(`/time-entries/${id}`, { method: "DELETE" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      toast({ title: "Time entry deleted" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to delete time entry", description: error.message, variant: "destructive" });
    },
  });
}
