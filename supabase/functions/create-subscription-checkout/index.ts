import { createClient } from "npm:@supabase/supabase-js@2.39.0";
import Stripe from "npm:stripe@14.25.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

/** Stripe Price IDs for each tier. Env overrides win; the fallbacks are the live
 * recurring prices created in the Stripe dashboard (price IDs are not sensitive). */
const STRIPE_PRICE_BASIC = Deno.env.get("STRIPE_PRICE_BASIC") ?? "price_1UntVbEVGyB6dc3kW9g6LsxQ";
const STRIPE_PRICE_PRO = Deno.env.get("STRIPE_PRICE_PRO") ?? "price_1UntVtEVGyB6dc3kBPgCwJMa";

function jsonResponse(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const DEFAULT_ALLOWED_ORIGINS = [
  "https://mapmyled.com",
  "https://www.mapmyled.com",
  "http://localhost:3000",
  "http://localhost:9002",
];

function allowedOrigins(): string[] {
  const configured = (Deno.env.get("ALLOWED_RETURN_ORIGINS") ?? "")
    .split(",")
    .map(v => v.trim().replace(/\/$/, ""))
    .filter(v => v.length > 0);
  return configured.length > 0 ? configured : DEFAULT_ALLOWED_ORIGINS;
}

function safeReturnOrigin(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    // Preview sandboxes (Bolt/StackBlitz webcontainers) get dynamic hostnames on
    // this domain; the checkout itself is created server-side, so these are safe.
    const host = url.hostname;
    if (
      allowedOrigins().includes(url.origin) ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.endsWith(".webcontainer-api.io") ||
      host.endsWith(".bolt.new") ||
      host.endsWith(".stackblitz.io")
    ) {
      return url.origin;
    }
    return null;
  } catch {
    return null;
  }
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
      return jsonResponse({ error: "Payments are not configured yet. Please try again later." }, 500);
    }
    if (!STRIPE_PRICE_BASIC || !STRIPE_PRICE_PRO) {
      return jsonResponse({ error: "Subscription plans are not configured yet. Please try again later." }, 500);
    }

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await createClient(supabaseUrl, anonKey).auth.getUser(token);
    if (!user) {
      return jsonResponse({ error: "Please sign in to subscribe." }, 401);
    }

    const body = await req.json();
    const returnUrl = body?.returnUrl;
    const tier = body?.tier === "pro" ? "pro" : body?.tier === "basic" ? "basic" : null;
    if (!tier) {
      return jsonResponse({ error: "Choose a plan to continue." }, 400);
    }
    const returnOrigin = safeReturnOrigin(returnUrl);
    if (!returnOrigin) {
      return jsonResponse({ error: "Invalid return address." }, 400);
    }

    const admin = createClient(supabaseUrl, serviceKey);

    const { data: profile, error: profileError } = await admin
      .from("users")
      .select("id, tier_source, stripe_customer_id")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (profile?.tier_source === "admin") {
      return jsonResponse({ error: "Your plan is managed by the site owner. Contact support to change it." }, 400);
    }

    const stripe = new Stripe(stripeKey, {
      apiVersion: "2024-06-20",
      httpClient: Stripe.createFetchHttpClient(),
    });

    let customerId = profile?.stripe_customer_id ?? null;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email ?? undefined,
        metadata: { supabase_user_id: user.id },
      });
      customerId = customer.id;
      await admin.from("users").update({ stripe_customer_id: customerId }).eq("id", user.id);
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [{ price: tier === "pro" ? STRIPE_PRICE_PRO : STRIPE_PRICE_BASIC, quantity: 1 }],
      subscription_data: { metadata: { supabase_user_id: user.id, tier } },
      success_url: `${returnOrigin}/account?subscription=success`,
      cancel_url: `${returnOrigin}/account?subscription=cancelled`,
    });

    if (!session.url) {
      return jsonResponse({ error: "Could not start checkout. Please try again." }, 500);
    }

    return jsonResponse({ url: session.url }, 200);
  } catch (err) {
    console.error("create-subscription-checkout failed:", err instanceof Error ? err.message : err);
    return jsonResponse({ error: "Could not start checkout. Please try again." }, 500);
  }
});
