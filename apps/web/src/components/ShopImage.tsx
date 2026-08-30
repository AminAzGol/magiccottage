import Image from "next/image";

type Props = {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
};

function optimizeSrc(src: string) {
  if (src.startsWith("/uploads/") && /\.(png|jpe?g|gif)$/i.test(src)) {
    return src.replace(/\.(png|jpe?g|gif)$/i, ".webp");
  }
  return src;
}

export function ShopImage({ src, alt, sizes, priority, className }: Props) {
  return (
    <Image
      src={optimizeSrc(src)}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      quality={80}
      className={className}
    />
  );
}

