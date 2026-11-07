import { getDictionary, type Locale } from "@/lib/i18n/dictionaries";
import NavBar from "@/components/landing/NavBar";
import Hero from "@/components/landing/Hero";
import Ticker from "@/components/landing/Ticker";
import Method from "@/components/landing/Method";
import Evidence from "@/components/landing/Evidence";
import Detections from "@/components/landing/Detections";
import ScopeBand from "@/components/landing/ScopeBand";
import Faq from "@/components/landing/Faq";
import FinalCta from "@/components/landing/FinalCta";
import Footer from "@/components/landing/Footer";

export default function LandingPage({ params }: { params: { locale: string } }) {
  const locale = params.locale as Locale;
  const dict = getDictionary(locale);

  return (
    <>
      <NavBar locale={locale} dict={dict} />
      <main>
        <Hero locale={locale} dict={dict} />
        <Ticker dict={dict} />
        <Method dict={dict} />
        <Evidence dict={dict} />
        <Detections dict={dict} />
        <ScopeBand dict={dict} />
        <Faq dict={dict} />
        <FinalCta locale={locale} dict={dict} />
      </main>
      <Footer locale={locale} dict={dict} />
    </>
  );
}
