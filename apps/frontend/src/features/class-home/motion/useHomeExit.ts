import type { RefObject } from "react";

import gsap from "gsap";

import { useRouter } from "@/shared/router";

/**
 * Leaving Home for a chat: the heading and ideas lift away while the box glides down to where the
 * chat's message bar sits, then the chat opens. With reduced motion it simply opens.
 */
export function useHomeExit(scope: RefObject<HTMLElement | null>) {
  const router = useRouter();
  return (href: string) => {
    const root = scope.current;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!root || still) {
      router.push(href);
      return;
    }
    const box = root.querySelector<HTMLElement>("[data-home=ask]");
    const drop = box ? Math.max(0, window.innerHeight - box.getBoundingClientRect().bottom - 24) : 0;
    gsap
      .timeline({ defaults: { ease: "power2.in" }, onComplete: () => router.push(href) })
      .to(root.querySelectorAll("[data-home=head], [data-home=chats], [data-home=ideas], [data-home=waiting]"), {
        y: -20,
        autoAlpha: 0,
        duration: 0.3,
        stagger: 0.05,
      })
      .to(box, { y: drop, duration: 0.45, ease: "power3.inOut" }, 0.05);
  };
}
