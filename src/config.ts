/**
 * Single source of truth for Sruthika Reddy's Gym configuration and copy.
 * Change WHATSAPP_NUMBER below to update every booking button across the site.
 */

export const WHATSAPP_NUMBER = '919848012345'; // Replace with real gym WhatsApp number (country code + digits, no + or spaces)

export const WHATSAPP_MESSAGE =
  "Hi, I'd like to book a free trial session at Sruthika Reddy's Gym.";

export function getWhatsAppUrl(): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`;
}

export const COPY = {
  brand: "Sruthika Reddy's Gym",
  cta: 'Book a free trial',
  headline: 'Ukku laanti body. Oka roju lo raadu.',
  subheadline: 'Strength training in Hyderabad. First session free.',
  steel: 'No mirror selfies. No shortcuts. Just steel, a coach and a plan.',
  programs: [
    {
      index: '01',
      title: 'Beginner Strength.',
      detail: '8 weeks. Learn the squat, the press and the deadlift, safely.',
    },
    {
      index: '02',
      title: 'Powerlifting.',
      detail: 'Three lifts. Get honestly strong at them.',
    },
    {
      index: '03',
      title: 'Fat Loss with Weights.',
      detail: 'Keep the muscle, lose the rest.',
    },
  ],
  howItStarts: '1. Come for a free trial. 2. A coach checks your form. 3. You leave with a plan.',
  timings: '5 AM to 11 AM. 4 PM to 10 PM. Monday to Saturday.',
  fire: 'Steel is made in fire.',
  lift: 'Your turn.',
  footer: "Sruthika Reddy's Gym, Hyderabad. Concept website.",
} as const;

export const MIN_KILOS = 20;
export const MAX_KILOS = 180;
