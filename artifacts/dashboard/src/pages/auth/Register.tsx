import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Clock } from "lucide-react";

export default function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { register, isRegistering, user } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (user) setLocation("/");
  }, [user, setLocation]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    register({ email, password });
  };

  return (
    <div className="min-h-screen flex w-full">
      <div className="flex-1 flex flex-col justify-center px-4 sm:px-6 lg:flex-none lg:px-20 xl:px-24 bg-background">
        <div className="mx-auto w-full max-w-sm lg:w-96">
          <div className="flex flex-col items-start gap-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary shadow-xl shadow-primary/20 mb-6">
              <Clock className="size-6 text-primary-foreground" />
            </div>
            <h2 className="text-3xl font-display font-bold tracking-tight text-foreground">
              Create an account
            </h2>
            <p className="text-sm text-muted-foreground">
              Start tracking your time professionally today
            </p>
          </div>

          <div className="mt-10">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-12 rounded-xl bg-muted/50 border-transparent focus:bg-background focus:border-primary focus:ring-primary/20 transition-all"
                  placeholder="name@example.com"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 rounded-xl bg-muted/50 border-transparent focus:bg-background focus:border-primary focus:ring-primary/20 transition-all"
                  placeholder="At least 6 characters"
                />
              </div>

              <Button
                type="submit"
                disabled={isRegistering}
                className="w-full h-12 rounded-xl text-base font-medium shadow-lg shadow-primary/25"
              >
                {isRegistering ? "Creating account..." : "Sign up"}
              </Button>
            </form>

            <div className="mt-8 text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-primary hover:text-primary/80 transition-colors">
                Sign in instead
              </Link>
            </div>
          </div>
        </div>
      </div>
      
      <div className="hidden lg:flex flex-1 relative bg-muted">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-secondary/20 z-0" />
        <img
          className="absolute inset-0 h-full w-full object-cover mix-blend-overlay opacity-50"
          src={`${import.meta.env.BASE_URL}images/auth-bg.png`}
          alt="Background"
        />
        <div className="absolute inset-0 flex items-center justify-center p-20 z-10">
          <div className="glass-panel p-12 rounded-3xl max-w-lg">
            <h3 className="text-2xl font-display font-bold text-foreground mb-4">Your business, elevated.</h3>
            <p className="text-muted-foreground text-lg leading-relaxed">
              Join thousands of professionals who trust TimeTracker to keep their work organized and their invoices paid on time.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
