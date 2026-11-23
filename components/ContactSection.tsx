import {
  COMPANY_CONTACT,
  buildTelLink,
  formatPhoneForDisplay,
} from "@/lib/company-contact";

export default function ContactSection() {
  return (
    <section className="bg-zinc-50 px-4 py-16 text-center">
      <div className="mx-auto max-w-lg">
        <h2 className="text-lg font-semibold text-zinc-900">
          Questions? Talk to Us
        </h2>
        <a
          href={buildTelLink(COMPANY_CONTACT.phone)}
          className="mt-3 block text-lg font-semibold tracking-wide text-indigo-700"
        >
          {formatPhoneForDisplay(COMPANY_CONTACT.phone)}
        </a>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {COMPANY_CONTACT.email && (
            <a
              href={`mailto:${COMPANY_CONTACT.email}`}
              className="rounded-full bg-indigo-600 px-6 py-3 font-semibold text-white transition hover:bg-indigo-700"
            >
              Email Us
            </a>
          )}
        </div>
        {COMPANY_CONTACT.email && (
          <p className="mt-3 text-sm text-zinc-500">{COMPANY_CONTACT.email}</p>
        )}
      </div>
    </section>
  );
}
