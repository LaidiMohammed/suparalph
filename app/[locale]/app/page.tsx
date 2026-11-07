import type { Metadata } from "next";
import { getDictionary, type Locale } from "@/lib/i18n/dictionaries";
import Console from "@/components/dashboard/Console";

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  const dict = getDictionary(params.locale);
  return {
    title: `${dict.app.title} — SupaRalph`,
    description: dict.meta.description,
    robots: { index: false, follow: false },
  };
}

export default function DashboardPage({ params }: { params: { locale: string } }) {
  const locale = params.locale as Locale;
  const dict = getDictionary(locale);
  return <Console locale={locale} dict={dict} />;
}
