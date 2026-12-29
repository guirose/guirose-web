import Link from "next/link";
import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<"a">, "href"> & { href: string };

export default function Enlace({ href, children, ...resto }: Props) {
  if (href.startsWith("https://"))
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...resto}>
        {children}
        <span className="sr-only"> (se abre en otra pestaña)</span>
      </a>
    );
  if (href.startsWith("#"))
    return (
      <a href={href} {...resto}>
        {children}
      </a>
    );
  return (
    <Link href={href} {...resto}>
      {children}
    </Link>
  );
}