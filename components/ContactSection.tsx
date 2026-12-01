import {
  COMPANY_CONTACT,
  buildTelLink,
  formatPhoneForDisplay,
} from "@/lib/company-contact";

export default function ContactSection() {
  return (
    <section id="contact" className="scroll-mt-16 bg-zinc-50 px-4 py-10 text-center sm:scroll-mt-20 sm:py-16">
      <div className="mx-auto max-w-lg">
        <h2 className="text-xl font-bold text-zinc-900 sm:text-2xl">
          Questions? Talk to us
        </h2>
        <div className="mt-5 flex flex-row items-center justify-center gap-4 sm:gap-8">
          <a
            href={buildTelLink(COMPANY_CONTACT.phone)}
            className="flex items-center gap-1.5 text-sm font-semibold tracking-wide text-indigo-700 sm:gap-2 sm:text-lg"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-4 w-4 shrink-0 sm:h-5 sm:w-5"
            >
              <path d="M6.6 10.8c1.4 2.8 3.8 5.2 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.2.5 2.5.8 3.9.8.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.5 21 3 13.5 3 4c0-.6.4-1 1-1h3c.6 0 1 .4 1 1 0 1.4.3 2.7.8 3.9.1.3.1.7-.2 1l-2.2 2.2z" />
            </svg>
            {formatPhoneForDisplay(COMPANY_CONTACT.phone)}
          </a>
          {COMPANY_CONTACT.email && (
            <a
              href={`mailto:${COMPANY_CONTACT.email}`}
              className="flex items-center gap-1.5 text-sm font-semibold tracking-wide text-indigo-700 sm:gap-2 sm:text-lg"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-4 w-4 shrink-0 sm:h-5 sm:w-5"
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
