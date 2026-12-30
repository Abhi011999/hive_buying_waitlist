import { Search, Users, ShoppingCart } from "lucide-react";

const steps = [
  {
    icon: Search,
    title: "Search what you want",
    description:
      "Find the product you're looking for: phones, bikes, anything you love.",
  },
  {
    icon: Users,
    title: "Join the group",
    description: "Join a group with people who want the same product.",
  },
  {
    icon: ShoppingCart,
    title: "Buy Together, Save More",
    description:
      "Once the group fills, the deal starts directly with the brand.",
  },
];

export default function HowItWorks() {
  return (
    <div className="w-full">
      <h2 className="mb-7 text-3xl font-semibold tracking-tight sm:text-4xl">
        How It Works
      </h2>
      <div className="grid gap-5 md:grid-cols-3">
        {steps.map(({ icon: Icon, title, description }, index) => (
          <article
            key={title}
            className="neo-surface flex items-start gap-4 rounded-[1.6rem] p-5 sm:p-6 md:flex-col">
            <div
              className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl ${index === 1 ? "neo-gold" : "neo-control text-honey-ink"}`}>
              <Icon size={25} aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
