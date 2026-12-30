import Link from "next/link";
import { ChevronRight } from "lucide-react";

type BreadcrumbItem = {
  label: string;
  href?: string;
};

export function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  const schema = {"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:items.map((item,index)=>({
    "@type":"ListItem",position:index+1,name:item.label,item:item.href?new URL(item.href,"https://www.hivebuying.com").href:undefined
  }))};
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="h-3.5 w-3.5" />}
          {item.href ? (
            <Link
              href={item.href}
              className="transition hover:text-foreground/80"
            >
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-foreground/80">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
