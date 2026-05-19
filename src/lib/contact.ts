export const PHONE = "9949462001";
export const PHONE_DISPLAY = "+91 99494 62001";
export const WHATSAPP_INTL = "919949462001";
export const EMAIL_INFO = "info@credunique.com";
export const EMAIL_SUPPORT = "support@credunique.com";
export const EMAIL_NOTIFY = "notify@credunique.com";
export const FACEBOOK_URL = "https://www.facebook.com/profile.php?id=61589860585282";
export const INSTAGRAM_URL = "https://www.instagram.com/credunique/";
export const MAPS_URL = "https://maps.app.goo.gl/Vg3GZ3yEbnLEX7es6";
export const OFFICE_ADDRESS_LINES = [
  "Wellwork, Plot no. 8-3-323/3, Ground Floor",
  "Vasavi MPM Grand, Ameerpet",
  "Hyderabad, Telangana – 500073, India",
  "Near Metro Pillar No. 1062",
];
export const BUSINESS_HOURS = "Monday – Saturday · 10:00 AM – 7:00 PM";

export function waLink(message = "Hi CredUnique, I'd like to discuss a loan enquiry.") {
  return `https://wa.me/${WHATSAPP_INTL}?text=${encodeURIComponent(message)}`;
}
