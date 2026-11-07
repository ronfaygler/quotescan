export const COMPANY_CONTACT = {
  phone: "+17477778977",
  whatsapp: "+17477778977",
  email: null as string | null,
};

// Placeholder: replace with the agency's real California Department of Insurance license number.
export const COMPANY_LICENSE_NUMBER = "0Z12345";

export function buildTelLink(phone: string): string {
  return `tel:${phone}`;
}

export function buildWhatsAppLink(phone: string): string {
  const digitsOnly = phone.replace(/\D/g, "");
  return `https://wa.me/${digitsOnly}`;
}

export function formatPhoneForDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, "").slice(-10);
  const area = digits.slice(0, 3);
  const prefix = digits.slice(3, 6);
  const line = digits.slice(6, 10);
  return `(${area}) ${prefix}-${line}`;
}
