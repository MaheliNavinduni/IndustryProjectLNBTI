import { prisma } from '../../../core/prisma.js';
import { escapeHtml, sendMail } from '../../../core/mailer.js';
import { getSettings } from '../../../core/settings.js';

/** Business details shown in the footer and on the contact page. */
export async function siteInfo() {
  const [settings, charges] = await Promise.all([
    getSettings(),
    prisma.deliveryCharge.findMany({ where: { isActive: true }, orderBy: { district: 'asc' }, select: { district: true, fee: true } }),
  ]);
  return {
    name: settings['business.name'],
    address: settings['business.address'],
    email: settings['business.email'],
    phone: settings['business.phone'],
    whatsapp: settings['business.whatsapp'],
    facebook: settings['social.facebook'],
    instagram: settings['social.instagram'],
    tiktok: settings['social.tiktok'],
    deliveryCharges: charges,
  };
}

export async function saveEnquiry({ name, email, phone, subject, message }) {
  await prisma.contactMessage.create({ data: { name, email, phone, subject, message } });
  const settings = await getSettings('business.');
  sendMail({
    to: settings['business.email'],
    replyTo: email,
    subject: `Website enquiry: ${subject}`,
    heading: 'New enquiry from the website',
    body: `<p><strong>${escapeHtml(name)}</strong> (${escapeHtml(email)}${phone ? `, ${escapeHtml(phone)}` : ''}) wrote:</p><p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>`,
  });
}
