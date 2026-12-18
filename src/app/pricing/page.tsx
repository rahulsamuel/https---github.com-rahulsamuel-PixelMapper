import Link from 'next/link';
import { CheckCircle2, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';

const plans = [
  {
    name: 'Basic',
    price: '$5.99',
    blurb: 'Everything you need to plan a single LED wall.',
    features: [
      'Pixel Map workspace',
      'LED Calculator with curving',
      'Rack Drawing',
      'Signal Flow diagrams',
      'Unlimited saved projects',
    ],
    highlight: false,
  },
  {
    name: 'Pro',
    price: '$9.99',
    blurb: 'For teams running multiple productions.',
    features: [
      'Everything in Basic',
      'Collaborate with your team',
      'Priority support',
      'Early access to new tools',
    ],
    highlight: true,
  },
];

const faqs = [
  {
    q: 'How does the free trial work?',
    a: 'Every new account gets a 7-day free trial with full access to every tool. No card is needed to start — you only pick a plan when the trial ends.',
  },
  {
    q: 'Can I cancel anytime?',
    a: 'Yes. Cancel from your Account page in one click. Your access continues until the end of the billing period you already paid for, and you will not be charged again.',
  },
  {
    q: 'Can I switch between Basic and Pro?',
    a: 'Yes. Upgrade or downgrade at any time from your Account page. The change applies immediately and billing is prorated by Stripe.',
  },
  {
    q: 'How do payments work?',
    a: 'Subscriptions are billed monthly by Stripe, the industry-standard payment provider. Your card details are stored and processed entirely by Stripe — MapMyLED never sees your card number.',
  },
  {
    q: 'What is included in every plan?',
    a: 'Both plans include the full toolset: pixel mapping, the LED calculator, rack drawing, signal flow, hardware lists, and unlimited LED products in your private library. There are no per-product fees.',
  },
];

export const metadata = {
  title: 'Pricing — MapMyLED',
  description: 'Simple monthly plans for professional LED wall mapping. 7-day free trial, cancel anytime.',
};

export default function PricingPage() {
  return (
    <div className="flex flex-col min-h-[calc(100svh-3.5rem)]">
      <main className="flex-1">
        {/* Plans */}
        <section className="py-16 lg:py-24">
          <div className="container px-4 md:px-8">
            <div className="text-center mb-12 space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border text-xs text-muted-foreground font-medium">
                Pricing
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Simple monthly plans</h1>
              <p className="text-muted-foreground max-w-xl mx-auto">
                Every new account includes a 7-day free trial with full access. Cancel anytime — your access lasts through the end of the billing period.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-6 max-w-3xl mx-auto">
              {plans.map(plan => (
                <div
                  key={plan.name}
                  className={`relative rounded-2xl border p-8 space-y-6 transition-all duration-300 ${
                    plan.highlight
                      ? 'border-primary/50 bg-primary/5 shadow-xl shadow-primary/10'
                      : 'border-border/60 bg-card/60'
                  }`}
                >
                  {plan.highlight && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-0.5 text-xs font-semibold text-primary-foreground">
                      Most popular
                    </span>
                  )}
                  <div>
                    <h2 className="text-lg font-semibold">{plan.name}</h2>
                    <p className="mt-1 text-4xl font-bold tracking-tight">
                      {plan.price}
                      <span className="text-base font-medium text-muted-foreground">/month</span>
                    </p>
                    <p className="mt-2 text-sm text-muted-foreground">{plan.blurb}</p>
                  </div>
                  <ul className="space-y-2">
                    {plan.features.map(f => (
                      <li key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
                        <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link href="/login?next=%2Faccount">
                    <Button className="w-full" variant={plan.highlight ? 'default' : 'outline'}>
                      Choose {plan.name}
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
            <p className="mt-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Shield className="w-4 h-4 text-primary" />
              7-day free trial on every new account · Payments secured by Stripe
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-16 border-t border-border/30 bg-muted/20">
          <div className="container px-4 md:px-8 max-w-3xl">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-center mb-10">
              Frequently asked questions
            </h2>
            <div className="space-y-4">
              {faqs.map(item => (
                <div key={item.q} className="rounded-xl border border-border/60 bg-card/60 p-6">
                  <h3 className="font-semibold">{item.q}</h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
            <div className="mt-10 text-center">
              <p className="text-sm text-muted-foreground mb-4">
                Have a question we did not answer?
              </p>
              <Link href="/contact">
                <Button variant="outline">Contact us</Button>
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
