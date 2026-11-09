// Bumped whenever the terms text changes materially, so stored leads can be
// matched back to the exact wording the user agreed to.
export const TERMS_VERSION = "2026-11-09";

export const TERMS_SECTIONS: { heading: string; body: string }[] = [
  {
    heading: "Quote request service",
    body:
      "Submitting this form is a request for an auto insurance quote, not an application for insurance and not a binding offer of coverage. Rates, eligibility, and final terms are determined by the insurance carrier.",
  },
  {
    heading: "Consent to be contacted",
    body:
      "By submitting this form, you agree that we and our licensed insurance partners may contact you at the phone number and email address you provided — including by call, text message, or automated dialer — to discuss your quote. Message and data rates may apply, and consent is not a condition of purchasing any insurance product.",
  },
  {
    heading: "Accuracy of information",
    body:
      "You confirm that the information you provide about yourself, your household drivers, and your vehicles is accurate to the best of your knowledge. Inaccurate information may affect the accuracy of any quote or the validity of any resulting policy.",
  },
  {
    heading: "How we use your information",
    body:
      "We use the information you submit to prepare your quote and share it with the licensed carrier or agency best able to serve your request. We do not sell your personal information. California residents have rights regarding their personal information under the California Consumer Privacy Act.",
  },
  {
    heading: "Governing law",
    body:
      "These terms are governed by the laws of the State of California, without regard to its conflict-of-laws principles.",
  },
];
