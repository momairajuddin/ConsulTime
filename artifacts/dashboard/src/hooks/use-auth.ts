import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchApi, setToken, clearToken, getToken, type User } from "@/lib/api-client";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";

export function useAuth() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const userQuery = useQuery({
    queryKey: ["/api/auth/me"],
    queryFn: async () => {
      const data = await fetchApi("/auth/me");
      return data.user as User;
    },
    retry: false,
    staleTime: Infinity,
    enabled: !!getToken(),
  });

  const loginMutation = useMutation({
    mutationFn: async (credentials: any) => {
      const data = await fetchApi("/auth/login", {
        method: "POST",
        body: JSON.stringify(credentials),
      });
      setToken(data.token);
      return data.user;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(["/api/auth/me"], user);
      setLocation("/");
      toast({ title: "Welcome back!" });
    },
    onError: (error: Error) => {
      toast({ title: "Login failed", description: error.message, variant: "destructive" });
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (credentials: any) => {
      const data = await fetchApi("/auth/register", {
        method: "POST",
        body: JSON.stringify(credentials),
      });
      setToken(data.token);
      return data.user;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(["/api/auth/me"], user);
      setLocation("/");
      toast({ title: "Account created successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Registration failed", description: error.message, variant: "destructive" });
    },
  });

  const logout = () => {
    clearToken();
    queryClient.clear();
    setLocation("/login");
  };

  return {
    user: userQuery.data,
    isLoading: userQuery.isLoading,
    login: loginMutation.mutate,
    isLoggingIn: loginMutation.isPending,
    register: registerMutation.mutate,
    isRegistering: registerMutation.isPending,
    logout,
  };
}
