const TEMPLATES = {
  otp_login: {
    templateKey: 'otp_login',
    category: 'authentication',
    isOtp: true,
    required: ['otpCode'],
    arabic: 'رمز التحقق الخاص بك هو {{otpCode}}. لا تشاركه مع أي شخص.',
    english: 'Your verification code is {{otpCode}}. Do not share it with anyone.'
  },
  booking_otp: {
    templateKey: 'booking_otp',
    category: 'authentication',
    isOtp: true,
    required: ['otpCode'],
    arabic: 'رمز تأكيد الحجز هو {{otpCode}}. لا تشاركه مع أي شخص.',
    english: 'Your booking confirmation code is {{otpCode}}. Do not share it with anyone.'
  },
  booking_confirmation: {
    templateKey: 'booking_confirmation',
    category: 'utility',
    isOtp: false,
    required: ['doctorName', 'time', 'manageUrl'],
    arabic: 'تم تأكيد حجزك مع {{doctorName}} في {{time}}. لإدارة الحجز استخدم هذا الرابط: {{manageUrl}}',
    english: 'Your appointment with {{doctorName}} at {{time}} has been confirmed. Manage your booking: {{manageUrl}}'
  },
  appointment_cancelled: {
    templateKey: 'appointment_cancelled',
    category: 'utility',
    isOtp: false,
    required: ['doctorName', 'time'],
    arabic: 'تم إلغاء موعدك مع {{doctorName}} المقرر في {{time}}.',
    english: 'Your appointment with {{doctorName}} scheduled at {{time}} has been cancelled.'
  },
  appointment_rescheduled: {
    templateKey: 'appointment_rescheduled',
    category: 'utility',
    isOtp: false,
    required: ['doctorName', 'oldTime', 'newTime', 'manageUrl'],
    arabic: 'تم تغيير موعدك مع {{doctorName}} من {{oldTime}} إلى {{newTime}}. لإدارة الحجز: {{manageUrl}}',
    english: 'Your appointment with {{doctorName}} has been rescheduled from {{oldTime}} to {{newTime}}. Manage booking: {{manageUrl}}'
  },
  appointment_delayed: {
    templateKey: 'appointment_delayed',
    category: 'utility',
    isOtp: false,
    required: ['doctorName', 'delayMinutes'],
    arabic: 'نعتذر، يوجد تأخير حوالي {{delayMinutes}} دقيقة في موعدك مع {{doctorName}}.',
    english: 'We apologize, there is approximately {{delayMinutes}} minutes delay for your appointment with {{doctorName}}.'
  },
  waitlist_offer: {
    templateKey: 'waitlist_offer',
    category: 'utility',
    isOtp: false,
    required: ['doctorName', 'time', 'acceptUrl'],
    arabic: 'أصبح متاحاً موعد مع {{doctorName}} في {{time}}. اضغط هنا للتأكيد: {{acceptUrl}}',
    english: 'A slot is now available with {{doctorName}} at {{time}}. Confirm here: {{acceptUrl}}'
  },
  review_thanks: {
    templateKey: 'review_thanks',
    category: 'marketing',
    isOtp: false,
    required: ['patientName', 'doctorName'],
    arabic: 'شكراً {{patientName}} على زيارتك للدكتور {{doctorName}}. نتمنى لك دوام الصحة والعافية.',
    english: 'Thank you {{patientName}} for visiting Dr {{doctorName}}. We wish you continued good health.'
  },
  phone_change_otp: {
    templateKey: 'phone_change_otp',
    category: 'authentication',
    isOtp: true,
    required: ['otpCode'],
    arabic: 'رمز تغيير رقم الهاتف هو {{otpCode}}. لا تشاركه مع أي شخص.',
    english: 'Your phone number change code is {{otpCode}}. Do not share it with anyone.'
  },
  erasure_otp: {
    templateKey: 'erasure_otp',
    category: 'authentication',
    isOtp: true,
    required: ['otpCode'],
    arabic: 'رمز تأكيد حذف الحساب هو {{otpCode}}. لا تشاركه مع أي شخص.',
    english: 'Your account deletion confirmation code is {{otpCode}}. Do not share it with anyone.'
  },
  team_invite: {
    templateKey: 'team_invite',
    category: 'utility',
    isOtp: false,
    required: ['inviteeName', 'clinicName', 'inviteUrl'],
    arabic: 'مرحبًا {{inviteeName}}، تمت دعوتك للانضمام إلى {{clinicName}}. اضغط هنا لقبول الدعوة: {{inviteUrl}}',
    english: 'Hello {{inviteeName}}, you have been invited to join {{clinicName}}. Click here to accept: {{inviteUrl}}'
  },
  data_export: {
    templateKey: 'data_export',
    category: 'utility',
    isOtp: false,
    required: ['downloadUrl'],
    arabic: 'بياناتك جاهزة للتحميل. الرابط صالح لمدة ٢٤ ساعة: {{downloadUrl}}',
    english: 'Your data export is ready. Link valid for 24 hours: {{downloadUrl}}'
  },
  subscription_hot_action: {
    templateKey: 'subscription_hot_action',
    category: 'utility',
    isOtp: false,
    required: ['clinicName', 'actionRequired'],
    arabic: 'إجراء مطلوب لاشتراك {{clinicName}}: {{actionRequired}}',
    english: 'Action required for {{clinicName}} subscription: {{actionRequired}}'
  },
  platform_alert: {
    templateKey: 'platform_alert',
    category: 'utility',
    isOtp: false,
    required: ['alertMessage'],
    arabic: 'تنبيه من المنصة: {{alertMessage}}',
    english: 'Platform alert: {{alertMessage}}'
  }
};

function interpolate(text, vars) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    vars && vars[key] !== undefined ? vars[key] : `{{${key}}}`
  );
}

function renderTemplate(templateKey, locale, payload) {
  const template = TEMPLATES[templateKey];
  if (!template) {
    return { error: 'unknown_template', templateKey };
  }

  const missing = template.required.filter(v => !payload || !(v in payload));
  if (missing.length > 0) {
    return { error: 'missing_template_variables', missing };
  }

  return {
    renderedArabic: interpolate(template.arabic, payload),
    renderedEnglish: interpolate(template.english, payload),
    category: template.category,
    isOtp: template.isOtp
  };
}

module.exports = { TEMPLATES, renderTemplate };
