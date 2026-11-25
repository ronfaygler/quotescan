import {
  COMPANY_CONTACT,
  buildTelLink,
  formatPhoneForDisplay,
} from "@/lib/company-contact";

export default function ContactSection() {
  return (
    <section id="contact" className="scroll-mt-16 bg-zinc-50 px-4 py-16 text-center sm:scroll-mt-20">
      <div className="mx-auto max-w-lg">
        <h2 className="text-2xl font-bold text-zinc-900">
          Questions? Talk to Us
        </h2>
        <div className="mt-5 flex flex-col items-center gap-3 sm:flex-row sm:justify-center sm:gap-8">
          <a
            href={buildTelLink(COMPANY_CONTACT.phone)}
            className="flex items-center gap-2 text-lg font-semibold tracking-wide text-indigo-700"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-5 w-5 shrink-0"
            >
              <path d="M6.6 10.8c1.4 2.8 3.8 5.2 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.2.5 2.5.8 3.9.8.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.5 21 3 13.5 3 4c0-.6.4-1 1-1h3c.6 0 1 .4 1 1 0 1.4.3 2.7.8 3.9.1.3.1.7-.2 1l-2.2 2.2z" />
            </svg>
            {formatPhoneForDisplay(COMPANY_CONTACT.phone)}
          </a>
          {COMPANY_CONTACT.email && (
            <a
              href={`mailto:${COMPANY_CONTACT.email}`}
              className="flex items-center gap-2 text-lg font-semibold tracking-wide text-indigo-700"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-5 w-5 shrink-0"
              >
                <path d="M4 4h16c.6 0 1 .4 1 1v14c0 .6-.4 1-1 1H4c-.6 0-1-.4-1-1V5c0-.6.4-1 1-1zm1.5 2 6.5 5.5L18.5 6h-13zm-.5 1.4V18h14V7.4l-6.3 5.4a1 1 0 0 1-1.4 0L5 7.4z" />
              </svg>
              {COMPANY_CONTACT.email}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
