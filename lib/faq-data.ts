import { COVERAGE_OPTIONS, COVERAGE_LABELS, COVERAGE_DESCRIPTIONS } from "./survey-types";
import { stripEmphasis } from "./faq-text";

export interface FaqItem {
  question: string;
  answer: string;
}

function buildCoverageAnswer(): string {
  return COVERAGE_OPTIONS.map(
    (option) => `**${COVERAGE_LABELS[option]}**: ${COVERAGE_DESCRIPTIONS[option]}`
  ).join("\n");
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: "Can I get car insurance if I have a DUI, an accident, or a lapse in coverage?",
    answer:
      "**Yes** - we specialize in coverage for high-risk and first-time drivers that other insurers turn away, including drivers with a DUI, an at-fault accident, or a lapse in coverage.",
  },
  {
    question: "What do I need to get a car insurance quote?",
    answer:
      "Just **your contact info and address, and your vehicle's year, make, and model - or its VIN**, which fills those in automatically. The request takes just minutes to submit.",
  },
  {
    question: "How fast can I get a quote and get covered?",
    answer:
      "Submitting your request takes **just minutes**, and our team follows up **quickly** to finalize your coverage.",
  },
  {
    question: "What coverage options are available?",
    answer: buildCoverageAnswer(),
  },
  {
    question: "What happens after I submit the quote form?",
    answer:
      "Our team will get your details and **find the best quote for you**, then **give you a call and an email** to explain everything.",
  },
];

export function buildFaqPageSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_ITEMS.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: stripEmphasis(item.answer),
      },
    })),
  };
}
