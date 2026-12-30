"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { containerVariants, itemVariants } from "@/lib/animation-variants";
import {
  FaInstagram,
  FaXTwitter,
  FaYoutube,
  FaLinkedinIn,
} from "react-icons/fa6";

export default function Footer() {
  return (
    <footer className="mt-8 w-full overflow-hidden border-t border-border bg-card px-5 sm:px-8 lg:px-12">
      {/* Footer content */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="mx-auto max-w-[1224px] pb-24 pt-8 lg:pb-3">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          {/* Left side - Logo and copyright */}
          <motion.div variants={itemVariants} className="flex flex-col gap-3">
            <Link href="/" aria-label="HiveBuying home">
              <img
                src="/hive-buying-black-logo.svg"
                alt="HiveBuying"
                className="h-8 w-auto"
              />
            </Link>
            <div className="text-xs text-muted-foreground">
              <p>Copyright © 2025 HiveBuying</p>
              <p>All rights reserved</p>
            </div>
          </motion.div>

          {/* Right side - Links and Socials */}
          <motion.div
            variants={itemVariants}
            className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
            {/* Social Icons */}
            <div className="flex items-center gap-5">
              <Link
                href="https://x.com/hivebuying?s=21"
                aria-label="HiveBuying on X"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground transition-colors duration-200 hover:text-foreground">
                <FaXTwitter aria-label="X" size={18} />
              </Link>
              <Link
                href="https://www.instagram.com/hivebuying/"
                aria-label="HiveBuying on Instagram"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground transition-colors duration-200 hover:text-foreground">
                <FaInstagram aria-label="Instagram" size={18} />
              </Link>
              <Link
                href="https://www.linkedin.com/company/hivebuying/"
                aria-label="HiveBuying on LinkedIn"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground transition-colors duration-200 hover:text-foreground">
                <FaLinkedinIn aria-label="LinkedIn" size={18} />
              </Link>
              <Link
                href="https://www.youtube.com/@Hivebuying"
                aria-label="HiveBuying on YouTube"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground transition-colors duration-200 hover:text-foreground">
                <FaYoutube aria-label="YouTube" size={20} />
              </Link>
            </div>

            {/* Legal Links */}
            <div className="flex gap-4 sm:gap-6">
              <Link
                href="/blog"
                className="text-xs text-muted-foreground underline underline-offset-2 transition-colors duration-200 hover:text-foreground">
                Blog
              </Link>
              <Link
                href="/faqs"
                className="text-xs text-muted-foreground underline underline-offset-2 transition-colors duration-200 hover:text-foreground">
                FAQs
              </Link>
              <Link
                href="/privacy"
                className="text-xs text-muted-foreground underline underline-offset-2 transition-colors duration-200 hover:text-foreground">
                Privacy Policy
              </Link>
            </div>
          </motion.div>
        </div>
      </motion.div>

      {/* Large background text */}
      <div className="pointer-events-none relative hidden w-full items-center justify-center overflow-hidden py-2 sm:flex lg:-my-4">
        <h2
          className="select-none whitespace-nowrap text-[clamp(4rem,15vw,14rem)] font-bold text-[#e6dfd3]"
          style={{
            maskImage:
              "linear-gradient(to bottom, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0) 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0) 100%)",
          }}>
          HIVEBUYING
        </h2>
      </div>
    </footer>
  );
}
