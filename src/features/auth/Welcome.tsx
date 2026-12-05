import { useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  ShoppingBasket,
  Leaf,
  ScanLine,
  MapPinned,
  RefreshCw,
} from "lucide-react";
import { api, refreshCsrf } from "../../api/client";
import type { User } from "../../types";
import { ErrorState } from "../../components/ui";
export default function Welcome({cloudAi=false}:{cloudAi?:boolean}) {
  const [mode, setMode] = useState<"register" | "login">("register");
  const nav = useNavigate();
  const qc = useQueryClient();
  const { register, handleSubmit } = useForm<{
    email: string;
    password: string;
    displayName: string;
  }>();
  const config = useQuery({
    queryKey: ["config"],
    queryFn: () => api<{ demoEnabled: boolean }>("/auth/config"),
  });
  const auth = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown }) =>
      api<User>("/auth/" + path, "POST", body),
    onSuccess: async (u) => {
      await refreshCsrf();
      qc.clear();
      qc.setQueryData(["me"], u);
      nav("/");
    },
  });
  return (
    <main className="welcome">
      <section className="welcome-story">
        <div className="brand">
          <ShoppingBasket />
          <span>BasketTwin</span>
          <Leaf size={17} />
        </div>
        <div>
          <p className="eyebrow">SHOPPING, WITH YOU IN MIND</p>
          <h1>
            Your basket.
            <br />A better fit.
          </h1>
          <p className="lead">
            A shopping companion that learns what you love, then helps you find
            the best basket nearby.
          </p>
          <div className="welcome-steps">
            {[
              [ScanLine, "Start with your list"],
              [MapPinned, "Find your best basket"],
              [RefreshCw, "Make every shop more you"],
            ].map(([Icon, t], i) => {
              const I = Icon as typeof ScanLine;
              return (
                <div key={i}>
                  <I size={22} />
                  <span>{t as string}</span>
                </div>
              );
            })}
          </div>
        </div>
        <p className="muted">
          Your shopping list. Your preferences. The best basket near you.
        </p>
      </section>
      <section className="welcome-form">
        <p className="eyebrow">A LITTLE LESS GUESSWORK</p>
        <h2>Meet your shopping twin.</h2>
        <p className="muted">
          Your preferences belong to you. Review every suggestion and stay in
          control.
        </p>
        {false && config.data?.demoEnabled && (
          <>
            <button
              className="button wide"
              disabled={auth.isPending}
              onClick={() => auth.mutate({ path: "demo" })}
            >
              Explore the demo
            </button>
            <p className="fine">
              No account needed. Isolated demo session, synthetic data and
              mocked AI.
            </p>
            <div className="divider">or make it yours</div>
          </>
        )}
        <div className="tabs">
          <button
            className={mode === "register" ? "active" : ""}
            onClick={() => setMode("register")}
          >
            Create account
          </button>
          <button
            className={mode === "login" ? "active" : ""}
            onClick={() => setMode("login")}
          >
            Sign in
          </button>
        </div>
        <form
          onSubmit={handleSubmit((body) => auth.mutate({ path: mode, body }))}
        >
          {mode === "register" && (
            <label>
              Your name
              <input
                autoComplete="name"
                {...register("displayName", { required: true })}
              />
            </label>
          )}
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              required
              {...register("email")}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              minLength={10}
              maxLength={72}
              required
              {...register("password")}
            />
          </label>
          <button className="button dark wide" disabled={auth.isPending}>
            {auth.isPending
              ? "Please wait…"
              : mode === "register"
                ? "Create your account"
                : "Sign in"}
          </button>
        </form>
        {auth.error && <ErrorState error={auth.error} />}
        <p className="fine">{cloudAi?"Images, list text and relevant preferences use DeepSeek through OpenRouter. See Settings for processing and retention details.":"Review AI processing details in Settings and on each upload screen."}</p>
      </section>
    </main>
  );
}
