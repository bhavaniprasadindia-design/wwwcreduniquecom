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
