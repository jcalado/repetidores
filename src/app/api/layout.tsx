import { BreadcrumbJsonLd, WebPageJsonLd } from "@/components/seo";
import type { Metadata } from "next";

const title = "API pública";
const description =
  "Documentação da API pública do Radioamador.info: repetidores, associações e estado reportado pela comunidade, em JSON e sem registo.";

export const metadata: Metadata = {
  title,
  description,
  keywords: ["API", "repetidores", "JSON", "radioamador", "associações", "dados abertos", "codeplug"],
  alternates: {
    canonical: "/api/",
  },
  openGraph: {
    title,
    description,
    type: "website",
    url: "/api/",
    siteName: "Radioamador.info",
    locale: "pt_PT",
    images: [{ url: "/og-default.jpg", width: 1200, height: 630, alt: title }],
  },
  twitter: {
    card: "summary",
    title,
    description,
    images: ["/og-default.png"],
  },
};

const breadcrumbs = [
  { name: "Início", url: "https://www.radioamador.info/" },
  { name: "API", url: "https://www.radioamador.info/api/" },
];

export default function ApiDocsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <WebPageJsonLd
        name={title}
        description={description}
        url="https://www.radioamador.info/api/"
        breadcrumb={breadcrumbs}
      />
      <BreadcrumbJsonLd items={breadcrumbs} />
      {children}
    </>
  );
}
