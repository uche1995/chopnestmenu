"use client";

import { useEffect, useState } from "react";

export function ScrollAwareMenuLink() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const browseButton = document.getElementById("browse-menu-cta");
    if (!browseButton) return;

    const observer = new IntersectionObserver(([entry]) => setIsVisible(!entry.isIntersecting));
    observer.observe(browseButton);
    return () => observer.disconnect();
  }, []);

  if (!isVisible) return null;
  return <a href="#menu" className="rounded-full bg-[#b8e334] px-4 py-2 text-sm font-semibold text-[#103d24]">Browse menu</a>;
}
