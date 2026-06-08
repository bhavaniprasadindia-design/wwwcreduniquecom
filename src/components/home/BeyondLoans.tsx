import { Link } from "@tanstack/react-router";
import { ArrowRight, Landmark } from "lucide-react";
import { Button } from "@/components/ui/button";

export function BeyondLoans() {
  return (
    <section
      className="relative border-b border-border py-20 sm:py-24"
      style={{ background: "linear-gradient(180deg, var(--tint-blue) 0%, #ffffff 100%)" }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-accent">
            <Landmark className="size-4" /> Business banking
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-primary sm:text-[2.4rem]">
            Beyond Loans: Business Banking Solutions
          </h2>
          <p className="mt-4 text-muted-foreground">
            Many businesses require more than traditional loans. CredUnique also supports
            discussions around Cash Credit facilities, Overdraft solutions, Invoice Financing, Trade
            Finance, Bank Guarantees, Letters of Credit and other business banking requirements.
          </p>
          <p className="mt-4 text-muted-foreground">
            Whether managing working capital, supporting procurement cycles or preparing for
            expansion, businesses often benefit from structured banking solutions in addition to
            conventional funding products.
          </p>

          <div className="mt-8 flex flex-col items-start gap-3">
            <Link to="/business-banking-solutions">
              <Button size="lg" className="h-12 px-6">
                Explore Business Banking Solutions <ArrowRight />
              </Button>
            </Link>
            <Link
              to="/industries-we-serve"
              className="inline-flex items-center gap-1 text-sm font-medium text-accent transition-colors hover:text-primary"
            >
              Industries We Serve <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
