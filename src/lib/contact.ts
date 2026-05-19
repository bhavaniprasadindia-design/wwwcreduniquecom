export const PHONE = "9949462001";
export const WHATSAPP_INTL = "919949462001";
export const EMAIL_INFO = "info@credunique.com";
export const EMAIL_NOTIFY = "notify@credunique.com";
export const FACEBOOK_URL = "https://www.facebook.com/profile.php?id=61589860585282";
export const INSTAGRAM_URL = "https://www.instagram.com/credunique/";

export function waLink(message = "Hi CredUnique, I'd like to discuss a loan enquiry.") {
  return `https://wa.me/${WHATSAPP_INTL}?text=${encodeURIComponent(message)}`;
}
