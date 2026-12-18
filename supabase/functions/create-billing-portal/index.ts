import { createClient } from "npm:@supabase/supabase-js@2.39.0";
import Stripe from "npm:stripe@14.25.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function jsonResponse(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function safeReturnOrigin(value: unknown, originHeader: string | null): string | null {
  const configured = (Deno.env.get("ALLOWED_RETURN_ORIGINS") ?? "")
    .split(",")
    .map(v => v.trim().replace(/\/$/, ""))
    .filter(v => v.length > 0);
  const allowed = configured.length > 0
    ? configured
    : [
      "https://mapmyled.com",
      "https://www.mapmyled.com",
      "http://localhost:3000",
      "http://localhost:9002",
    ];
  const candidates: string[] = [];
  if (typeof value === "string" && value.length > 0) candidates.push(value);
  if (originHeader) candidates.push(originHeader);
  for (const candidate of candidates) {
    try {
      const url = new URL(candidate);
      if (url.protocol !== "https:" && url.protocol !== "http:") continue;
      const host = url.hostname;
      if (
        allowed.includes(url.origin) ||
        host === "localhost" ||
        host === "127.0.0.1" ||
        host.endsWith(".webcontainer-api.io") ||
        host.endsWith(".bolt.new") ||
        host.endsWith(".stackblitz.io")
      ) {
        return url.origin;
      }
    } catch {
      /* not a URL, try next candidate */
    }
  }
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) {
      return jsonResponse({ error: "Payments are not configured." }, 500);
    }

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await createClient(supabaseUrl, anonKey).auth.getUser(token);
    if (!user) {
      return jsonResponse({ error: "Please sign in to manage your payment method." }, 401);
    }

    const admin = createClient(supabaseUrl, serviceKey);
    const { data: profile, error: profileError } = await admin
      .from("users")
      .select("stripe_customer_id")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile?.stripe_customer_id) {
      return jsonResponse({ error: "No billing account yet. Subscribe to a plan first." }, 400);
    }

    const stripe = new Stripe(stripeKey, {
      apiVersion: "2024-06-20",
      httpClient: Stripe.createFetchHttpClient(),
    });

    const returnOrigin = safeReturnOrigin(null, req.headers.get("Origin")) ?? "https://mapmyled.com";

    const session = await stripe.billingPortal.sessions.create({
      customer: profile.stripe_customer_id,
      return_url: `${returnOrigin}/account`,
    });

    return jsonResponse({ url: session.url }, 200);
  } catch (err) {
    console.error("create-billing-portal failed:", err instanceof Error ? err.message : err);
    return jsonResponse({ error: "Could not open payment settings. Please try again." }, 500);
  }
});
