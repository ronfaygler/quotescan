import {
  COMPANY_CONTACT,
  buildTelLink,
  buildWhatsAppLink,
  formatPhoneForDisplay,
} from "@/lib/company-contact";

export default function ContactSection() {
  return (
    <section className="bg-zinc-50 px-4 py-16 text-center">
      <div className="mx-auto max-w-lg">
        <h2 className="text-2xl font-bold text-zinc-900">
          Questions? Talk to Us
        </h2>
        <a
          href={buildTelLink(COMPANY_CONTACT.phone)}
          className="mt-3 block text-lg font-medium text-indigo-700"
        >
          {formatPhoneForDisplay(COMPANY_CONTACT.phone)}
        </a>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <a
            href={buildWhatsAppLink(COMPANY_CONTACT.whatsapp)}
            className="rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white transition hover:bg-emerald-700"
          >
            WhatsApp Us
          </a>
          {COMPANY_CONTACT.email && (
            <a
              href={`mailto:${COMPANY_CONTACT.email}`}
              className="rounded-full bg-indigo-600 px-6 py-3 font-semibold text-white transition hover:bg-indigo-700"
            >
              Email Us
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
