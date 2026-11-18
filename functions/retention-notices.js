'use strict';

// Keep the date in ISO format and explicitly labelled UTC in every translation.
const COPY = {
  en: ['MSI event records — upcoming retention expiry', 'Your MSI event records are scheduled to reach their retention expiry on {date} (UTC).', 'Please download any invitation files and response reports you wish to keep. Contact MSI support if this date needs review.'],
  it: ['MSI — prossima scadenza di conservazione dei dati dell’evento', 'Il periodo di conservazione dei dati del tuo evento MSI terminerà il {date} (UTC).', 'Scarica i file degli inviti e i report delle risposte che desideri conservare. Contatta l’assistenza MSI se questa data deve essere verificata.'],
  de: ['MSI-Veranstaltungsdaten — bevorstehendes Ende der Aufbewahrung', 'Die Aufbewahrungsfrist für Ihre MSI-Veranstaltungsdaten endet voraussichtlich am {date} (UTC).', 'Bitte laden Sie alle Einladungsdateien und Antwortberichte herunter, die Sie behalten möchten. Wenden Sie sich an den MSI-Support, wenn dieses Datum überprüft werden muss.'],
  es: ['MSI — próximo fin del plazo de conservación de los datos del evento', 'El plazo de conservación de los datos de tu evento MSI finalizará el {date} (UTC).', 'Descarga los archivos de invitaciones y los informes de respuestas que quieras conservar. Contacta con el soporte de MSI si es necesario revisar esta fecha.'],
  fr: ['MSI — fin prochaine de la conservation des données de l’événement', 'La période de conservation des données de votre événement MSI prendra fin le {date} (UTC).', 'Veuillez télécharger les fichiers d’invitation et les rapports de réponses que vous souhaitez conserver. Contactez l’assistance MSI si cette date doit être vérifiée.'],
  ar: ['MSI — اقتراب انتهاء مدة الاحتفاظ ببيانات الحدث', 'من المقرر أن تنتهي مدة الاحتفاظ ببيانات حدثك لدى MSI في {date} (UTC).', 'يرجى تنزيل ملفات الدعوات وتقارير الردود التي ترغب في الاحتفاظ بها. تواصل مع دعم MSI إذا كان هذا التاريخ يحتاج إلى مراجعة.'],
  he: ['MSI — תקופת שמירת נתוני האירוע עומדת להסתיים', 'תקופת שמירת נתוני האירוע שלך ב-MSI צפויה להסתיים בתאריך {date} (UTC).', 'יש להוריד את קובצי ההזמנות ואת דוחות התשובות שברצונך לשמור. ניתן לפנות לתמיכת MSI אם יש צורך לבדוק את התאריך.'],
  ja: ['MSI — イベント記録の保存期間終了のお知らせ', 'MSIのイベント記録の保存期間は、{date}（UTC）に終了する予定です。', '保存しておきたい招待状ファイルや回答レポートをダウンロードしてください。この日付の確認が必要な場合は、MSIサポートまでお問い合わせください。'],
  ru: ['MSI — приближается окончание срока хранения данных мероприятия', 'Срок хранения данных вашего мероприятия в MSI завершится {date} (UTC).', 'Скачайте файлы приглашений и отчёты об ответах, которые хотите сохранить. Если эту дату нужно проверить, обратитесь в службу поддержки MSI.'],
  sw: ['MSI — muda wa kuhifadhi taarifa za tukio unakaribia kuisha', 'Muda wa kuhifadhi taarifa za tukio lako kwenye MSI unatarajiwa kuisha tarehe {date} (UTC).', 'Tafadhali pakua faili za mialiko na ripoti za majibu unazotaka kuhifadhi. Wasiliana na usaidizi wa MSI ikiwa tarehe hii inahitaji kukaguliwa.'],
  zh: ['MSI — 活动记录保存期限即将届满', '您的 MSI 活动记录保存期限预计将于 {date}（UTC）届满。', '请下载您希望保留的邀请函文件和回复报告。如需核对此日期，请联系 MSI 支持团队。'],
};

function emailLanguage(row) {
  const form = row.form || {};
  const meta = row.meta || {};
  const raw = row.preferredLanguage || form.preferredLanguage || meta.preferredLanguage || row.language || form.language;
  if (typeof raw !== 'string') return null;
  const language = raw.toLowerCase().split(/[-_]/)[0];
  return COPY[language] ? language : null;
}

function noticeCopy(language, expiryAt) {
  if (!COPY[language]) throw new Error('Unsupported retention notice language');
  const [subject, first, second] = COPY[language];
  const date = new Date(expiryAt).toISOString().slice(0, 10);
  return { subject, html: `<div lang="${language}" dir="${['ar', 'he'].includes(language) ? 'rtl' : 'ltr'}"><p>${first.replace('{date}', date)}</p><p>${second}</p></div>` };
}
module.exports = { emailLanguage, noticeCopy };
