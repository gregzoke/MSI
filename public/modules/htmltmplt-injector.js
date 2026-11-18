export async function generatePersonalizedHtml(templateId, userData) {
  const response = await fetch(`/templates/${templateId}.html`);
  let html = await response.text();

  const placeholderMap = {
    "{{GUEST_NAME}}": userData.guestName,
    "{{WEDDING_TITLE}}": userData.weddingTitle,
    "{{EVENT_DATE}}": userData.eventDate,
    "{{EVENT_TIME}}": userData.eventTime,
    "{{IMAGE_URL}}": userData.imageUrl,
    // Add more mappings as needed
  };

  for (const [key, value] of Object.entries(placeholderMap)) {
    html = html.replaceAll(key, value || "");
  }

  return html;
}
