"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  UsersRound,
  BadgeCheck,
  Smartphone,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import Header from "@/components/header";
import Footer from "@/components/footer";
import HowItWorks from "@/components/how-it-works";
import { PopularProducts } from "@/components/popular-products";
import { BrandLogos } from "@/components/brand-logos";
import { BrandGallery } from "@/components/brand-gallery";

const buyers = ["/face-1.webp", "/face-2.webp", "/face-3.webp", "/face-4.webp"];

export default function HomePage() {
  return (
    <main className="min-h-screen overflow-x-clip">
      <Header />
      <section className="mx-auto grid w-full max-w-[1320px] items-center gap-7 px-5 pb-12 pt-24 sm:gap-10 sm:px-8 sm:pb-16 sm:pt-32 lg:grid-cols-[1fr_0.97fr] lg:gap-16 lg:px-12 lg:pb-14 lg:pt-36">
        <div className="min-w-0">
          <div className="neo-control mb-5 inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold text-honey-ink">
            <UsersRound size={16} aria-hidden="true" />
            Community buying
          </div>
          <h1 className="max-w-xl text-[clamp(3rem,7vw,5.6rem)] font-semibold leading-[.98] tracking-[-0.065em] text-foreground">
            Team Up &amp;{" "}
            <span className="block text-honey-ink">Pay Less!</span>
          </h1>
          <p className="mt-5 max-w-lg text-xl font-medium leading-snug sm:text-2xl">
            We help you pay less by not buying alone.
          </p>
          <p className="mt-3 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
            When people who want the same product come together and buy as a
            group, everyone gets a better price than buying alone.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2 sm:gap-3">
            <Link
              href="/explore"
              className="neo-gold inline-flex min-h-12 items-center justify-center gap-3 rounded-full px-4 py-3 text-sm font-semibold sm:px-6 sm:text-base">
              Explore buying groups <ArrowRight size={19} aria-hidden="true" />
            </Link>
            <Link
              href="#how-it-works"
              className="neo-control inline-flex min-h-12 items-center justify-center rounded-full px-4 py-3 text-sm font-semibold sm:px-6">
              How it works
            </Link>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="flex -space-x-3" aria-hidden="true">
              {buyers.map((image) => (
                <Image
                  key={image}
                  src={image}
                  alt=""
                  width={44}
                  height={44}
                  className="h-9 w-9 rounded-full border-[2px] border-background object-cover shadow-soft sm:h-11 sm:w-11 sm:border-[3px]"
                />
              ))}
            </div>
            <div>
              <p className="text-sm font-semibold">
                🎉 12309+ people already joined
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                For any queries,{" "}
                <Link
                  href="https://wa.link/5vzeno"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-honey-ink underline-offset-2 hover:underline">
                  <FaWhatsapp aria-hidden="true" /> reach out to us
                </Link>
              </p>
            </div>
          </div>
        </div>
        <Link
          href="/explore/phones"
          className="hero-showcase group relative isolate flex min-h-[340px] flex-col overflow-hidden rounded-[2.25rem] p-5 sm:min-h-[480px] sm:p-7 lg:min-h-[510px]">
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="neo-control grid h-12 w-12 place-items-center rounded-2xl text-honey-ink">
                <Smartphone size={23} aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold">Phones</p>
                <p className="text-xs text-muted-foreground">12+ top brands</p>
              </div>
            </div>
            <span className="neo-control grid h-11 w-11 place-items-center rounded-full group-hover:text-honey-ink">
              <ArrowUpRight size={20} aria-hidden="true" />
            </span>
          </div>
          <div className="relative my-2 flex min-h-0 flex-1 items-center justify-center">
            <div className="hero-orbit relative aspect-square w-[min(68%,340px)] rounded-full p-[9px] sm:p-3">
              <div className="hero-orbit-inner absolute inset-[9px] overflow-hidden rounded-full sm:inset-3">
                <Image
                  src="/iphones_transparentbg.webp"
                  alt="Silver, orange and blue phones"
                  fill
                  sizes="(max-width: 640px) 260px, 340px"
                  className="scale-[1.42] object-cover object-[50%_100%] drop-shadow-xl transition-transform duration-500 group-hover:scale-[1.47]"
                  priority
                />
              </div>
              <span
                aria-hidden="true"
                className="absolute right-[13%] top-[6%] h-5 w-5 rounded-full bg-[#fff0be] shadow-gold sm:h-7 sm:w-7"
              />
            </div>
            <div className="neo-surface absolute bottom-0 left-0 flex items-center gap-3 rounded-2xl px-3 py-2.5 sm:bottom-2 sm:px-4 sm:py-3">
              <span className="neo-gold grid h-10 w-10 place-items-center rounded-xl">
                <UsersRound size={20} aria-hidden="true" />
              </span>
              <div>
                <p className="text-2xl font-semibold tabular-nums leading-none">
                  17
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Active groups
                </p>
              </div>
            </div>
          </div>
          <div className="neo-inset relative z-10 mt-4 flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
            <span className="flex items-center gap-2 text-sm font-medium">
              <BadgeCheck
                size={18}
                className="text-honey-ink"
                aria-hidden="true"
              />{" "}
              170 bought together
            </span>
            <span className="text-xs font-semibold text-honey-ink sm:text-sm">
              Explore phones <span aria-hidden="true">→</span>
            </span>
          </div>
        </Link>
      </section>

      <PopularProducts />
      <section
        id="how-it-works"
        className="mx-auto w-full max-w-[1320px] px-5 py-12 sm:px-8 sm:py-16 lg:px-12">
        <HowItWorks />
      </section>
      <BrandGallery />
      <BrandLogos />
      <Footer />
    </main>
  );
}
