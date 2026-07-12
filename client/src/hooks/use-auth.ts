import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type SafeUser } from "@shared/routes";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface AuthState {
  user: SafeUser | null;
  login: (user: SafeUser) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      login: (user) => set({ user }),
      logout: () => set({ user: null }),
    }),
    {
      name: "auth-storage",
    }
  )
);

export function useLogin() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const login = useAuthStore((state) => state.login);

  return useMutation({
    mutationFn: async (credentials: typeof api.auth.login.input._type) => {
      const res = await fetch(api.auth.login.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Login failed");
      }

      const data = await res.json();
      return api.auth.login.responses[200].parse(data);
    },
    onSuccess: (user) => {
      login(user);
      toast({
        title: "Welcome back!",
        description: `Logged in as ${user.username}`,
      });
      setLocation("/dashboard");
    },
    onError: (error: Error) => {
      toast({
        title: "Login Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useLogout() {
  const [, setLocation] = useLocation();
  const logout = useAuthStore((state) => state.logout);

  return () => {
    logout();
    setLocation("/");
  };
}
