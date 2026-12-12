import Link from "next/link";
import Image from "next/image";

type BrandLogoProps = { imageId: string | null; href?: string; className?: string; imageClassName?: string };

export function BrandLogo({ imageId, href = "/", className = "", imageClassName = "" }: BrandLogoProps) {
  const image = imageId ? <Image src={`/api/images/${imageId}`} alt="Chopnest Restaurant and Bakery" width={760} height={760} unoptimized className={`h-12 w-auto max-w-full object-contain ${imageClassName}`} /> : <span className="text-lg font-bold tracking-wide text-[#103d24]">CHOPNEST <span className="font-normal">Restaurant &amp; Bakery</span></span>;
  return <Link href={href} aria-label="Chopnest Restaurant and Bakery home" className={`inline-flex min-w-0 items-center ${className}`}>{image}</Link>;
}
