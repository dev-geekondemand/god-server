const sendMail = require('../middlewares/sendMail.js');
const { sendSms } = require('./sendSms.js');
const Category = require('../models/serviceCategory.js');

// Where the ops team gets told about new signups and requests. Overridable per
// environment so the test backend doesn't page the real support inbox/phone.
const ADMIN_NOTIFY_EMAIL = process.env.ADMIN_NOTIFY_EMAIL || 'support@geekondemand.in';
const ADMIN_NOTIFY_PHONE = process.env.ADMIN_NOTIFY_PHONE || '+918790498446';

const fullNameOf = (person) =>
  [person?.fullName?.first, person?.fullName?.last].filter(Boolean).join(' ') || 'Unknown';

const lines = (fields) =>
  Object.entries(fields)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([label, value]) => `${label}: ${value}`)
    .join('\n');

// Fire-and-forget: the signup/request has already succeeded, so a mail or SMS
// failure is logged and never surfaces to (or delays) the user's response.
const notifyAdmin = ({ subject, text, sms }) => {
  if (process.env.ADMIN_NOTIFICATIONS_DISABLED === 'true') return;

  sendMail({ to: ADMIN_NOTIFY_EMAIL, subject, text })
    .catch((err) => console.error('[notifyAdmin:email]', err?.message || err));

  sendSms(ADMIN_NOTIFY_PHONE, sms)
    .catch((err) => console.error('[notifyAdmin:sms]', err?.message || err));
};

// `via` is how they signed up: 'Phone OTP', 'Google', 'Microsoft', ...
const notifyNewSeeker = (seeker, via) => {
  const name = fullNameOf(seeker);
  notifyAdmin({
    subject: `New seeker signup: ${name}`,
    text: `A new seeker has signed up on GeekOnDemand.\n\n${lines({
      Name: name,
      Phone: seeker.phone,
      Email: seeker.email,
      'Signed up via': via,
      'Referral code': seeker.refCode,
      'Seeker ID': seeker._id,
      Time: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    })}\n\n- GeekOnDemand`,
    sms: `GeekOnDemand: New seeker signup - ${name} (${seeker.phone || seeker.email || 'no contact'}) via ${via}.`,
  });
};

// `kind` is 'Individual' or 'Corporate'. primarySkill is a Category id, so its
// title is looked up here rather than making every caller do it.
const notifyNewGeek = async (geek, kind) => {
  const skill = await Category.findById(geek.primarySkill).select('title').lean()
    .then((cat) => cat?.title)
    .catch(() => undefined);
  const name = fullNameOf(geek);
  notifyAdmin({
    subject: `New ${kind.toLowerCase()} geek signup: ${geek.companyName || name}`,
    text: `A new ${kind.toLowerCase()} geek has signed up on GeekOnDemand.\n\n${lines({
      Name: name,
      Company: geek.companyName,
      Mobile: geek.mobile,
      'Primary skill': skill,
      'Years of experience': geek.yoe,
      GSTIN: geek.GSTIN,
      'Referral code': geek.refCode,
      'Geek ID': geek._id,
      Time: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    })}\n\n- GeekOnDemand`,
    sms: `GeekOnDemand: New ${kind.toLowerCase()} geek signup - ${geek.companyName || name} (${geek.mobile})${skill ? `, ${skill}` : ''}.`,
  });
};

const notifyNewRequest = (request, { seeker, geek, category, brand }) => {
  const seekerName = fullNameOf(seeker);
  const geekName = geek.companyName || fullNameOf(geek);
  const address = request.address
    ? [request.address.line1, request.address.city, request.address.pin].filter(Boolean).join(', ')
    : null;
  notifyAdmin({
    subject: `New service request: ${category.title}`,
    text: `A new service request has been sent on GeekOnDemand.\n\n${lines({
      Service: category.title,
      Brand: brand?.name,
      Mode: request.mode,
      Seeker: `${seekerName} (${seeker.phone || seeker.email || 'no contact'})`,
      Geek: `${geekName} (${geek.mobile})`,
      Scheduled: request.scheduledAt?.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
      Address: address,
      'Request ID': request._id,
      Time: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    })}\n\n- GeekOnDemand`,
    sms: `GeekOnDemand: New ${category.title} request from ${seekerName} to ${geekName}.`,
  });
};

module.exports = { notifyNewSeeker, notifyNewGeek, notifyNewRequest };
