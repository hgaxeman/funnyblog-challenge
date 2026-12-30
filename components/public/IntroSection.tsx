"use client";

import { useLayoutEffect, useRef } from "react";
import Link from "next/link";

/**
 * Reproduces the template's jQuery behaviour: the intro block lives in the
 * sidebar on wide screens and moves to the top of #main at <=1280px.
 */
export function IntroSection() {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const originalParent = element.parentNode;
    const originalNextSibling = element.nextSibling;
    const media = window.matchMedia("(max-width: 1280px)");

    const place = () => {
      const main = document.getElementById("main");
      const sidebar = document.getElementById("sidebar");
      if (!main || !sidebar) return;
      if (media.matches) {
        main.prepend(element);
      } else {
        sidebar.prepend(element);
      }
    };

    place();
    media.addEventListener("change", place);
    return () => {
      media.removeEventListener("change", place);
      if (originalParent) originalParent.insertBefore(element, originalNextSibling);
    };
  }, []);

  return (
    <section id="intro" ref={ref}>
      <Link href="/" className="logo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/logo.jpg" alt="FunnyBlog" />
      </Link>
      <header>
        <h2>FunnyBlog</h2>
        <p>Stories worth sharing, from people worth reading.</p>
      </header>
    </section>
  );
}
