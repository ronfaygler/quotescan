import { FAQ_ITEMS, buildFaqPageSchema } from "@/lib/faq-data";
import { splitEmphasis } from "@/lib/faq-text";

export default function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-16 bg-gradient-to-b from-zinc-50 to-white px-4 py-16 sm:scroll-mt-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildFaqPageSchema()) }}
      />
      <div className="mx-auto max-w-3xl">
        <p className="text-center text-sm font-semibold uppercase tracking-wide text-indigo-600">
          FAQ
        </p>
        <h2 className="mt-2 text-center text-2xl font-bold text-zinc-900">
          Frequently Asked Questions
        </h2>
        <dl className="mt-8 space-y-4">
          {FAQ_ITEMS.map((item, index) => (
            <div
              key={item.question}
              className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm transition hover:border-indigo-200 hover:shadow-md"
            >
              <dt className="flex items-start gap-3 font-semibold text-zinc-900">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
                  {index + 1}
                </span>
                <span className="pt-0.5">{item.question}</span>
              </dt>
              <dd className="mt-3 space-y-1 pl-10 text-sm text-zinc-600">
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
