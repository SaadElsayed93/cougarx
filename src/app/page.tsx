import { isSupabaseConfigured } from "@/lib/supabase/config";
import { ShieldCheck, Database, CheckCircle2, AlertCircle } from "lucide-react";

export default function HomePage() {
  const configured = isSupabaseConfigured();

  return (
    <main className="min-h-screen flex items-center justify-center bg-zinc-950 text-zinc-100 p-6">
      <div className="max-w-lg w-full rounded-2xl border border-zinc-800 bg-zinc-900/70 p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">CougarX</h1>
            <p className="text-sm text-zinc-400">
              Account Vault &amp; Team Hub — Stage 0 Checkpoint
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-zinc-300">
              <Database className="h-4 w-4 text-indigo-400" />
              Supabase Connection
            </span>
            {configured ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-400 border border-emerald-500/30">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Configured
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-400 border border-amber-500/30">
                <AlertCircle className="h-3.5 w-3.5" />
                Waiting for .env.local
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-400 leading-relaxed">
            {configured
              ? "Supabase environment variables are loaded and ready for Stage 1 (Database & RLS)."
              : "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local to connect your Supabase project."}
          </p>
        </div>
      </div>
    </main>
  );
}
