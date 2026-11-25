import { FAQ_ITEMS, buildFaqPageSchema } from "@/lib/faq-data";
import { splitEmphasis } from "@/lib/faq-text";

export default function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-16 bg-gradient-to-b from-zinc-50 to-white px-4 py-10 sm:scroll-mt-20 sm:py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildFaqPageSchema()) }}
      />
      <div className="mx-auto max-w-3xl">
        <p className="text-center text-xs font-semibold uppercase tracking-wide text-indigo-600 sm:text-sm">
          FAQ
        </p>
        <h2 className="mt-2 text-center text-xl font-bold text-zinc-900 sm:text-2xl">
          Frequently Asked Questions
        </h2>
        <dl className="mt-6 space-y-3 sm:mt-8 sm:space-y-4">
          {FAQ_ITEMS.map((item, index) => (
            <div
              key={item.question}
              className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-indigo-200 hover:shadow-md sm:p-6"
            >
              <dt className="flex items-start gap-2 text-sm font-semibold text-zinc-900 sm:gap-3 sm:text-base">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 sm:h-7 sm:w-7 sm:text-sm">
                  {index + 1}
                </span>
                <span className="pt-0.5">{item.question}</span>
              </dt>
              <dd className="mt-2 space-y-1 pl-8 text-xs text-zinc-600 sm:mt-3 sm:pl-10 sm:text-sm">
                {item.answer.split("\n").map((line) => (
                  <p key={line}>
                    {splitEmphasis(line).map((segment, i) =>
                      segment.emphasis ? (
                        <strong key={i} className="font-semibold text-indigo-700">
                          {segment.text}
                        </strong>
                      ) : (
                        <span key={i}>{segment.text}</span>
                      )
                    )}
                  </p>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
