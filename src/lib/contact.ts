// CRM-connected number — used everywhere by default (WhatsApp, call buttons, footer, etc.)
export const PHONE = "6301462001";
export const PHONE_DISPLAY = "+91 63014 62001";
export const WHATSAPP_INTL = "916301462001";
// Owner's direct line — shown only on the Contact page as a secondary direct number.
export const PHONE_OWNER = "9949462001";
export const PHONE_OWNER_DISPLAY = "+91 99494 62001";
export const EMAIL_INFO = "info@credunique.com";
export const EMAIL_SUPPORT = "support@credunique.com";
export const EMAIL_NOTIFY = "notify@credunique.com";
export const FACEBOOK_URL = "https://www.facebook.com/profile.php?id=61589860585282";
export const INSTAGRAM_URL = "https://www.instagram.com/credunique/";
export const LINKEDIN_URL = "https://www.linkedin.com/company/credunique/";
export const MAPS_URL = "https://maps.app.goo.gl/Vg3GZ3yEbnLEX7es6";

// Business ecosystem — parent company and founder. Used for natural,
// contextual backlinks across the site (footer, About, legal pages, schema).
export const PARENT_COMPANY_URL = "https://gourangatechnologies.com";
export const PARENT_COMPANY_NAME = "Gouranga Technologies LLP";
export const FOUNDER_URL = "https://bhavaniprasad.in";
export const FOUNDER_NAME = "Bhavani Prasad";
export const OFFICE_ADDRESS_LINES = [
  "Wellwork, Plot no. 8-3-323/3, Lower Ground Floor",
  "Vasavi MPM Grand, Ameerpet",
  "Hyderabad, Telangana – 500073, India",
  "Near Metro Pillar No. 1062",
];
export const BUSINESS_HOURS = "Monday – Saturday · 10:00 AM – 7:00 PM";

export function waLink(message = "Hi CredUnique, I'd like to discuss a loan enquiry.") {
  return `https://wa.me/${WHATSAPP_INTL}?text=${encodeURIComponent(message)}`;
}

// Calendly booking link — used by the "Free Consultation" / "Book a
// consultation" buttons. Visitors book a slot in a popup over the site;
// Calendly emails both the visitor and CredUnique a confirmation + invite.
export const CALENDLY_URL = "https://calendly.com/credunique/new-meeting";

type CalendlyApi = {
  initPopupWidget: (options: { url: string }) => void;
};

declare global {
  interface Window {
    Calendly?: CalendlyApi;
  }
}

/**
 * Open the Calendly booking popup over the current page. Falls back to opening
 * the booking link in a new tab if the Calendly widget script hasn't loaded
 * yet (or JS/3rd-party scripts are blocked), so the action never breaks.
 */
export function openCalendly(): void {
  if (typeof window === "undefined") return;
  if (window.Calendly?.initPopupWidget) {
    window.Calendly.initPopupWidget({ url: CALENDLY_URL });
    return;
  }
  window.open(CALENDLY_URL, "_blank", "noopener,noreferrer");
}
