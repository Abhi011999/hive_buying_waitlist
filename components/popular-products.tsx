"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

const products = [
  {
    id: 1,
    name: "Phones",
    slug: "phones",
    image: "/phones.webp",
    hasImage: true,
    fillContainer: true,
    scale: "",
    hoverScale: "",
    brandCount: "12+",
    activeGroups: 17,
    categories: ["Samsung", "OnePlus", "Apple", "+4"],
    groupName: "Techies",
    boughtTogether: 170,
    description: "Pick what you love from top brands",
  },
  {
    id: 2,
    name: "Gadgets",
    slug: "gadgets",
    image: "/airpods-promax.webp",
    hasImage: true,
    fillContainer: true,
    scale: "",
    hoverScale: "",
    brandCount: "20+",
    activeGroups: 32,
    categories: ["Apple", "Marshall", "Sony", "+18"],
    groupName: "Early Adopters",
    boughtTogether: 203,
    description: "Pick your product from top brands",
  },
  {
    id: 3,
    name: "Home Appliances",
    slug: "home-appliances",
    image: "/home-appliances.webp",
    hasImage: true,
    fillContainer: true,
    scale: "",
    hoverScale: "",
    brandCount: "15+",
    activeGroups: 18,
    categories: ["Samsung", "Sony", "Voltas", "+8"],
    groupName: "Home Makers",
    boughtTogether: 134,
    description: "Pick your product from top brands",
  },
  {
    id: 4,
    name: "Bikes",
    slug: "bikes",
    image: "/bikes.webp",
    hasImage: true,
    fillContainer: true,
    scale: "",
    hoverScale: "",
    brandCount: "16+",
    activeGroups: 12,
    categories: ["Royal Enfield", "Triumph", "TVS", "+3"],
    groupName: "Riders",
    boughtTogether: 89,
    description: "Pick your product from top brands",
  },
  {
    id: 5,
    name: "Cars",
    slug: "cars",
    image: "/cars.webp",
    hasImage: true,
    fillContainer: true,
    scale: "",
    hoverScale: "",
    brandCount: "23+",
    activeGroups: 7,
    categories: ["Maruti", "Mahindra", "Tata", "+2"],
    groupName: "Auto Enthusiasts",
    boughtTogether: 67,
    description: "Pick your product from top brands",
  },
];

export function PopularProducts() {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  function scroll(direction: number) {
    scrollContainerRef.current?.scrollBy({
      left: direction * 300,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <section className="mx-auto w-full max-w-[1320px] px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Most Bought Together
          </h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Top products people are buying together right now.
          </p>
        </div>
        <div className="flex gap-2 xl:hidden">
          <button
            onClick={() => scroll(-1)}
            className="neo-control grid h-10 w-10 place-items-center rounded-full"
            aria-label="Scroll categories left">
            <ChevronLeft size={19} />
          </button>
          <button
            onClick={() => scroll(1)}
            className="neo-control grid h-10 w-10 place-items-center rounded-full"
            aria-label="Scroll categories right">
            <ChevronRight size={19} />
          </button>
        </div>
      </div>
      <div
        ref={scrollContainerRef}
        data-lenis-prevent-horizontal
        className="custom-scrollbar -mx-3 flex snap-x snap-mandatory gap-4 overflow-x-auto px-3 pb-6 pt-3 xl:mx-0 xl:grid xl:grid-cols-5 xl:overflow-visible xl:px-0">
        {products.map((product) => (
          <Link
            key={product.id}
            href={`/explore/${product.slug}`}
            className="neo-surface group relative flex w-[258px] shrink-0 snap-start flex-col rounded-[1.6rem] p-3 transition hover:-translate-y-0.5 xl:w-auto">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[1.1rem] bg-secondary">
              <Image
                src={product.image}
                alt={product.name}
                fill
                sizes="(max-width: 1280px) 258px, 224px"
                className="object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </div>
            <div className="flex flex-1 flex-col px-2 pb-2 pt-4">
              <p className="text-lg font-semibold leading-tight">
                {product.name} Group
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {product.description}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Choose from {product.brandCount} top brands
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {product.categories.map((category) => (
                  <span
                    key={category}
                    className="rounded-md bg-secondary px-2 py-1 text-[11px] font-medium">
                    {category}
                  </span>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border/70 pt-3">
                <div>
                  <p className="text-xl font-semibold tabular-nums leading-none text-honey-ink">
                    {product.activeGroups}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Active groups
                  </p>
                </div>
                <div>
                  <p className="text-xl font-semibold tabular-nums leading-none">
                    {product.boughtTogether}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Bought together
                  </p>
                </div>
              </div>
              <span className="mt-auto flex items-center justify-between gap-2 pt-4 text-sm font-semibold text-honey-ink">
                Explore{" "}
                <ChevronRight
                  size={17}
                  className="transition-transform group-hover:translate-x-1"
                />
              </span>
            </div>
          </Link>
        ))}
      </div>
      <div className="mt-5 flex justify-center">
        <Link
          href="/explore"
          className="neo-gold inline-flex min-h-12 items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold">
          Explore All Categories <ChevronRight size={18} />
        </Link>
      </div>
    </section>
  );
}
