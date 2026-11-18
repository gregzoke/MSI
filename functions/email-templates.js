
const EMAIL_TEMPLATES = {
  en: {
    scanner_activation: {
      subject: "MSI QR activated - {{entitlementId}}",
      html: `
        <p>Hello,</p>

        <p>Your <strong>MSI QR</strong> access has been activated.</p>

        <table cellpadding="6" cellspacing="0" style="border-collapse:collapse;">
          <tr><td><strong>Entitlement ID</strong></td><td>{{entitlementId}}</td></tr>
          <tr><td><strong>Plan</strong></td><td>{{planLabel}}</td></tr>
          <tr><td><strong>Scan allowance</strong></td><td>{{scanAllowance}}</td></tr>
          <tr><td><strong>Delegate seats</strong></td><td>{{maxDelegateSeats}}</td></tr>
          <tr><td><strong>Valid to</strong></td><td>{{validTo}}</td></tr>
          <tr><td><strong>Access scope</strong></td><td>{{scopeId}}</td></tr>
        </table>

        <p>
          <a href="{{scannerUrl}}">Open Scanner</a><br/>
          <a href="{{delegatesUrl}}">Open Delegate Management</a>
        </p>

        <p style="font-size:13px;color:#475569;">
          Stripe remains the official payment receipt sender for card payments. This MSI email confirms service activation.
        </p>

        <p>Best regards,<br/>MySpecialInvitation</p>
      `
    },

   scanner_delegate_invite: {
    subject: "MSI QR Code delegate invitation",
    text: [
      "You have been invited to act as an MSI QR Code scanning delegate.",
      "",
      "Host account: {{ownerDisplay}}",
      "Invite ID: {{inviteId}}",
      "Invitation page: {{landingUrl}}",
      "Invite expires: {{expiresAtText}}",
      "Delegate access valid to: {{validToText}}",
      "",
      "Required steps:",
      "1. If you do not yet have an MSI account, open the MSI login page first:",
      "   https://www.myspecialinvitation.com/login.html",
      "2. Sign in to MSI QR using the same email address this invitation was sent to.",
      "3. Continue from the invitation page and accept the invite.",
      "",
      "If you were not expecting this invitation, ignore this email."
    ].join("\n"),
    html: `
      <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.5; color: #111;">
        <h2>MSI QR Code delegate invitation</h2>
        <p>You have been invited to act as an <strong>MSI QR Code</strong> scanning delegate.</p>

        <p>
          <strong>Host account:</strong> {{ownerDisplay}}<br>
          <strong>Invite ID:</strong> {{inviteId}}<br>
          <strong>Invite expires:</strong> {{expiresAtText}}<br>
          <strong>Delegate access valid to:</strong> {{validToText}}
        </p>

        <h3>Required steps</h3>
        <ol>
          <li>
            If you do not yet have an MSI account, open the MSI login page first:
            <br><a href="https://www.myspecialinvitation.com/login.html">https://www.myspecialinvitation.com/login.html</a>
          </li>
          <li>Sign in to MSI QR using the <strong>same email address</strong> this invitation was sent to.</li>
          <li>Continue from the invitation page and accept the invite.</li>
        </ol>

        <p>
          <a href="{{landingUrl}}" style="display:inline-block;padding:10px 16px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;">
            Open delegate invitation
          </a>
        </p>

        <p>If the button does not work, use this link:</p>
        <p><a href="{{landingUrl}}">{{landingUrl}}</a></p>

        <p>If you were not expecting this invitation, you can ignore this email.</p>
      </div>
    `
    }

  },



  ar: {
    scanner_activation: {
     subject: "تم تفعيل رمز الاستجابة السريعة MSI -{{entitlementId}}",
      html: `
        <p>مرحبًا،</p>

        <p>لك <strong>MSI QR</strong>تم تفعيل الوصول.</p>

        <table cellpadding="6" cellspacing="0" style="border-collapse:collapse;">
        <tr><td><strong>معرّف الاستحقاق</strong></td><td>{{entitlementId}}</td></tr>
        <tr><td><strong>يخطط</strong></td><td>{{planLabel}}</td></tr>
        <tr><td><strong>بدل المسح الضوئي</strong></td><td>{{scanAllowance}}</td></tr>
        <tr><td><strong>مقاعد المندوبين</strong></td><td>{{maxDelegateSeats}}</td></tr>
        <tr><td><strong>صالح لـ</strong></td><td>{{validTo}}</td></tr>
        <tr><td><strong>نطاق الوصول</strong></td><td>{{scopeId}}</td></tr>
        </table>

        <p>
        <a href="{{scannerUrl}}">افتح الماسح الضوئي</a><br/>
        <a href="{{delegatesUrl}}">إدارة المندوبين المفتوحة</a>
        </p>

        <p style="font-size:13px;color:#475569;">
        لا تزال Stripe هي الجهة الرسمية المُرسِلة لإيصالات الدفع عبر البطاقات. تؤكد هذه الرسالة الإلكترونية من MSI تفعيل الخدمة.
        </p>

        <p>أطيب التحيات،<br/>دعوتي الخاصة</p>
        `
    },

    scanner_delegate_invite: {
  subject: "دعوة تفويض MSI QR Code",
  text: [
    "تمت دعوتك للعمل كمفوّض مسح في MSI QR Code.",
    "",
    "حساب المضيف: {{ownerDisplay}}",
    "معرّف الدعوة: {{inviteId}}",
    "صفحة الدعوة: {{landingUrl}}",
    "تنتهي الدعوة في: {{expiresAtText}}",
    "صلاحية وصول المفوّض حتى: {{validToText}}",
    "",
    "الخطوات المطلوبة:",
    "1. إذا لم يكن لديك حساب MSI بعد، افتح أولاً صفحة تسجيل الدخول إلى MSI:",
    "   https://www.myspecialinvitation.com/login.html",
    "2. سجّل الدخول إلى MSI QR باستخدام نفس عنوان البريد الإلكتروني الذي أُرسلت إليه هذه الدعوة.",
    "3. تابع من صفحة الدعوة واقبل الدعوة.",
    "",
    "إذا لم تكن تتوقع هذه الدعوة، يمكنك تجاهل هذه الرسالة."
  ].join("\n"),
  html: `
    <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.5; color: #111;" dir="rtl">
      <h2>دعوة تفويض MSI QR Code</h2>
      <p>تمت دعوتك للعمل كمفوّض مسح في <strong>MSI QR Code</strong>.</p>

      <p>
        <strong>حساب المضيف:</strong> {{ownerDisplay}}<br>
        <strong>معرّف الدعوة:</strong> {{inviteId}}<br>
        <strong>تنتهي الدعوة في:</strong> {{expiresAtText}}<br>
        <strong>صلاحية وصول المفوّض حتى:</strong> {{validToText}}
      </p>

      <h3>الخطوات المطلوبة</h3>
      <ol>
        <li>
          إذا لم يكن لديك حساب MSI بعد، افتح أولاً صفحة تسجيل الدخول إلى MSI:
          <br><a href="https://www.myspecialinvitation.com/login.html">https://www.myspecialinvitation.com/login.html</a>
        </li>
        <li>سجّل الدخول إلى MSI QR باستخدام <strong>نفس عنوان البريد الإلكتروني</strong> الذي أُرسلت إليه هذه الدعوة.</li>
        <li>تابع من صفحة الدعوة واقبل الدعوة.</li>
      </ol>

      <p>
        <a href="{{landingUrl}}" style="display:inline-block;padding:10px 16px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;">
          فتح دعوة التفويض
        </a>
      </p>

      <p>إذا لم يعمل الزر، استخدم هذا الرابط:</p>
      <p><a href="{{landingUrl}}">{{landingUrl}}</a></p>

      <p>إذا لم تكن تتوقع هذه الدعوة، يمكنك تجاهل هذه الرسالة.</p>
    </div>
  `
}

        },




  zh: {
    scanner_activation: {
      subject: "MSI二维码已激活 -{{entitlementId}}",
      html: `
        <p>你好，</p>

        <p>你的 <strong>MSI QR</strong>访问权限已激活。</p>

        <table cellpadding="6" cellspacing="0" style="border-collapse:collapse;">
        <tr><td><strong>授权 ID</strong></td><td>{{entitlementId}}</td></tr>
        <tr><td><strong>计划</strong></td><td>{{planLabel}}</td></tr>
        <tr><td><strong>扫描限额</strong></td><td>{{scanAllowance}}</td></tr>
        <tr><td><strong>代表席位</strong></td><td>{{maxDelegateSeats}}</td></tr>
        <tr><td><strong>有效</strong></td><td>{{validTo}}</td></tr>
        <tr><td><strong>访问范围</strong></td><td>{{scopeId}}</td></tr>
        </table>

        <p>
        <a href="{{scannerUrl}}">打开扫描仪</a><br/>
        <a href="{{delegatesUrl}}">开放式委托管理</a>
        </p>

        <p style="font-size:13px;color:#475569;">
        Stripe 仍然是信用卡支付的官方付款收据发送方。这封 MSI 邮件确认服务已激活。
        </p>

        <p>此致，<br/>我的特别邀请</p>
        `
    },

    scanner_delegate_invite: {
  subject: "MSI 二维码委托邀请",
  text: [
    "您已被邀请担任 MSI 二维码扫描委托人。",
    "",
    "主办账号：{{ownerDisplay}}",
    "邀请 ID：{{inviteId}}",
    "邀请页面：{{landingUrl}}",
    "邀请到期时间：{{expiresAtText}}",
    "委托权限有效期至：{{validToText}}",
    "",
    "操作步骤：",
    "1. 如果您还没有 MSI 账号，请先打开 MSI 登录页面：",
    "   https://www.myspecialinvitation.com/login.html",
    "2. 使用收到此邀请的同一邮箱地址登录 MSI QR。",
    "3. 从邀请页面继续并接受邀请。",
    "",
    "如果您并未预期收到此邀请，可忽略此邮件。"
  ].join("\n"),
  html: `
    <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.5; color: #111;">
      <h2>MSI 二维码委托邀请</h2>
      <p>您已被邀请担任 <strong>MSI 二维码</strong>扫描委托人。</p>

      <p>
        <strong>主办账号：</strong> {{ownerDisplay}}<br>
        <strong>邀请 ID：</strong> {{inviteId}}<br>
        <strong>邀请到期时间：</strong> {{expiresAtText}}<br>
        <strong>委托权限有效期至：</strong> {{validToText}}
      </p>

      <h3>操作步骤</h3>
      <ol>
        <li>
          如果您还没有 MSI 账号，请先打开 MSI 登录页面：
          <br><a href="https://www.myspecialinvitation.com/login.html">https://www.myspecialinvitation.com/login.html</a>
        </li>
        <li>使用收到此邀请的<strong>同一邮箱地址</strong>登录 MSI QR。</li>
        <li>从邀请页面继续并接受邀请。</li>
      </ol>

      <p>
        <a href="{{landingUrl}}" style="display:inline-block;padding:10px 16px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;">
          打开委托邀请
        </a>
      </p>

      <p>如果按钮无法使用，请打开此链接：</p>
      <p><a href="{{landingUrl}}">{{landingUrl}}</a></p>

      <p>如果您并未预期收到此邀请，可忽略此邮件。</p>
    </div>
  `
}



  },

  

  de: {
    scanner_activation: {

      subject: "MSI QR aktiviert -{{entitlementId}}",
      html: `
        <p>Hallo,</p>

        <p>Dein <strong>MSI QR</strong>Der Zugriff wurde aktiviert.</p>

        <table cellpadding="6" cellspacing="0" style="border-collapse:collapse;">
        <tr><td><strong>Berechtigungs-ID</strong></td><td>{{entitlementId}}</td></tr>
        <tr><td><strong>Planen</strong></td><td>{{planLabel}}</td></tr>
        <tr><td><strong>Scan-Zulassung</strong></td><td>{{scanAllowance}}</td></tr>
        <tr><td><strong>Delegiertenplätze</strong></td><td>{{maxDelegateSeats}}</td></tr>
        <tr><td><strong>Gültig bis</strong></td><td>{{validTo}}</td></tr>
        <tr><td><strong>Zugriffsbereich</strong></td><td>{{scopeId}}</td></tr>
        </table>

        <p>
        <a href="{{scannerUrl}}">Scanner öffnen</a><br/>
        <a href="{{delegatesUrl}}">Offenes Delegiertenmanagement</a>
        </p>

        <p style="font-size:13px;color:#475569;">
        Stripe ist weiterhin der offizielle Absender von Zahlungsbelegen für Kartenzahlungen. Diese MSI-E-Mail bestätigt die Aktivierung des Dienstes.
        </p>

        <p>Beste grüße,<br/>Meine besondere Einladung</p>
        `
    },


scanner_delegate_invite: {
  subject: "MSI QR Code Delegierteneinladung",
  text: [
    "Sie wurden eingeladen, als MSI QR Code-Scan-Delegierter zu fungieren.",
    "",
    "Host-Konto: {{ownerDisplay}}",
    "Einladungs-ID: {{inviteId}}",
    "Einladungsseite: {{landingUrl}}",
    "Einladung läuft ab am: {{expiresAtText}}",
    "Delegierten-Zugang gültig bis: {{validToText}}",
    "",
    "Erforderliche Schritte:",
    "1. Falls Sie noch kein MSI-Konto haben, öffnen Sie zuerst die MSI-Anmeldeseite:",
    "   https://www.myspecialinvitation.com/login.html",
    "2. Melden Sie sich bei MSI QR mit derselben E-Mail-Adresse an, an die diese Einladung gesendet wurde.",
    "3. Öffnen Sie anschließend die Einladungsseite und akzeptieren Sie die Einladung.",
    "",
    "Falls Sie diese Einladung nicht erwartet haben, können Sie diese E-Mail ignorieren."
  ].join("\n"),
  html: `
    <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.5; color: #111;">
      <h2>MSI QR Code Delegierteneinladung</h2>
      <p>Sie wurden eingeladen, als <strong>MSI QR Code</strong>-Scan-Delegierter zu fungieren.</p>

      <p>
        <strong>Host-Konto:</strong> {{ownerDisplay}}<br>
        <strong>Einladungs-ID:</strong> {{inviteId}}<br>
        <strong>Einladung läuft ab am:</strong> {{expiresAtText}}<br>
        <strong>Delegierten-Zugang gültig bis:</strong> {{validToText}}
      </p>

      <h3>Erforderliche Schritte</h3>
      <ol>
        <li>
          Falls Sie noch kein MSI-Konto haben, öffnen Sie zuerst die MSI-Anmeldeseite:
          <br><a href="https://www.myspecialinvitation.com/login.html">https://www.myspecialinvitation.com/login.html</a>
        </li>
        <li>Melden Sie sich bei MSI QR mit derselben <strong>E-Mail-Adresse</strong> an, an die diese Einladung gesendet wurde.</li>
        <li>Öffnen Sie anschließend die Einladungsseite und akzeptieren Sie die Einladung.</li>
      </ol>

      <p>
        <a href="{{landingUrl}}" style="display:inline-block;padding:10px 16px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;">
          Delegierteneinladung öffnen
        </a>
      </p>

      <p>Falls die Schaltfläche nicht funktioniert, verwenden Sie bitte diesen Link:</p>
      <p><a href="{{landingUrl}}">{{landingUrl}}</a></p>

      <p>Falls Sie diese Einladung nicht erwartet haben, können Sie diese E-Mail ignorieren.</p>
    </div>
  `
}

  },




  es: {
    scanner_activation: {
      subject: "MSI QR activado -{{entitlementId}}",
      html: `
        <p>Hola,</p>

        <p>Su <strong>MSI QR</strong>El acceso ha sido activado.</p>

        <table cellpadding="6" cellspacing="0" style="border-collapse:collapse;">
        <tr><td><strong>ID de derecho</strong></td><td>{{entitlementId}}</td></tr>
        <tr><td><strong>Plan</strong></td><td>{{planLabel}}</td></tr>
        <tr><td><strong>Permiso de escaneo</strong></td><td>{{scanAllowance}}</td></tr>
        <tr><td><strong>Asientos de delegado</strong></td><td>{{maxDelegateSeats}}</td></tr>
        <tr><td><strong>Válido para</strong></td><td>{{validTo}}</td></tr>
        <tr><td><strong>Alcance del acceso</strong></td><td>{{scopeId}}</td></tr>
        </table>

        <p>
        <a href="{{scannerUrl}}">Abrir escáner</a><br/>
        <a href="{{delegatesUrl}}">Gestión abierta de delegados</a>
        </p>

        <p style="font-size:13px;color:#475569;">
        Stripe sigue siendo el emisor oficial de los recibos de pago para las transacciones con tarjeta. Este correo electrónico de MSI confirma la activación del servicio.
        </p>

        <p>Atentamente,<br/>MiInvitaciónEspecial</p>
        `


    },


 scanner_delegate_invite: {
  subject: "Invitación de delegado MSI QR Code",
  text: [
    "Has sido invitado a actuar como delegado de escaneo de MSI QR Code.",
    "",
    "Cuenta del anfitrión: {{ownerDisplay}}",
    "ID de invitación: {{inviteId}}",
    "Página de invitación: {{landingUrl}}",
    "La invitación vence: {{expiresAtText}}",
    "Acceso del delegado válido hasta: {{validToText}}",
    "",
    "Pasos requeridos:",
    "1. Si aún no tienes una cuenta MSI, abre primero la página de inicio de sesión de MSI:",
    "   https://www.myspecialinvitation.com/login.html",
    "2. Inicia sesión en MSI QR con la misma dirección de correo electrónico a la que se envió esta invitación.",
    "3. Continúa desde la página de invitación y acepta la invitación.",
    "",
    "Si no esperabas esta invitación, puedes ignorar este correo electrónico."
  ].join("\n"),
  html: `
    <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.5; color: #111;">
      <h2>Invitación de delegado MSI QR Code</h2>
      <p>Has sido invitado a actuar como <strong>delegado de escaneo de MSI QR Code</strong>.</p>

      <p>
        <strong>Cuenta del anfitrión:</strong> {{ownerDisplay}}<br>
        <strong>ID de invitación:</strong> {{inviteId}}<br>
        <strong>La invitación vence:</strong> {{expiresAtText}}<br>
        <strong>Acceso del delegado válido hasta:</strong> {{validToText}}
      </p>

      <h3>Pasos requeridos</h3>
      <ol>
        <li>
          Si aún no tienes una cuenta MSI, abre primero la página de inicio de sesión de MSI:
          <br><a href="https://www.myspecialinvitation.com/login.html">https://www.myspecialinvitation.com/login.html</a>
        </li>
        <li>Inicia sesión en MSI QR con la <strong>misma dirección de correo electrónico</strong> a la que se envió esta invitación.</li>
        <li>Continúa desde la página de invitación y acepta la invitación.</li>
      </ol>

      <p>
        <a href="{{landingUrl}}" style="display:inline-block;padding:10px 16px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;">
          Abrir invitación de delegado
        </a>
      </p>

      <p>Si el botón no funciona, utiliza este enlace:</p>
      <p><a href="{{landingUrl}}">{{landingUrl}}</a></p>

      <p>Si no esperabas esta invitación, puedes ignorar este correo electrónico.</p>
    </div>
  `
}

  },


  fr: {
    scanner_activation: {
      subject: "MSI QR activé -{{entitlementId}}",
      html: `
        <p>Bonjour,</p>

        <p>Ton <strong>MSI QR</strong>L'accès a été activé.</p>

        <table cellpadding="6" cellspacing="0" style="border-collapse:collapse;">
        <tr><td><strong>Identifiant de droit</strong></td><td>{{entitlementId}}</td></tr>
        <tr><td><strong>Plan</strong></td><td>{{planLabel}}</td></tr>
        <tr><td><strong>Autorisation de numérisation</strong></td><td>{{scanAllowance}}</td></tr>
        <tr><td><strong>Sièges des délégués</strong></td><td>{{maxDelegateSeats}}</td></tr>
        <tr><td><strong>Valable jusqu'à</strong></td><td>{{validTo}}</td></tr>
        <tr><td><strong>Étendue de l'accès</strong></td><td>{{scopeId}}</td></tr>
        </table>

        <p>
        <a href="{{scannerUrl}}">Ouvrir le scanner</a><br/>
        <a href="{{delegatesUrl}}">Gestion des délégués ouverts</a>
        </p>

        <p style="font-size:13px;color:#475569;">
        Stripe demeure l'expéditeur officiel des reçus de paiement pour les paiements par carte. Ce courriel MSI confirme l'activation du service.
        </p>

        <p>Cordialement,<br/>MonInvitationSpéciale</p>
        `

    },

 scanner_delegate_invite: {
  subject: "Invitation de délégué MSI QR Code",
  text: [
    "Vous avez été invité à agir en tant que délégué de scan MSI QR Code.",
    "",
    "Compte hôte : {{ownerDisplay}}",
    "ID d’invitation : {{inviteId}}",
    "Page d’invitation : {{landingUrl}}",
    "Expiration de l’invitation : {{expiresAtText}}",
    "Accès du délégué valable jusqu’au : {{validToText}}",
    "",
    "Étapes requises :",
    "1. Si vous n’avez pas encore de compte MSI, ouvrez d’abord la page de connexion MSI :",
    "   https://www.myspecialinvitation.com/login.html",
    "2. Connectez-vous à MSI QR avec la même adresse e-mail que celle à laquelle cette invitation a été envoyée.",
    "3. Continuez depuis la page d’invitation et acceptez l’invitation.",
    "",
    "Si vous ne vous attendiez pas à cette invitation, vous pouvez ignorer cet e-mail."
  ].join("\n"),
  html: `
    <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.5; color: #111;">
      <h2>Invitation de délégué MSI QR Code</h2>
      <p>Vous avez été invité à agir en tant que <strong>délégué de scan MSI QR Code</strong>.</p>

      <p>
        <strong>Compte hôte :</strong> {{ownerDisplay}}<br>
        <strong>ID d’invitation :</strong> {{inviteId}}<br>
        <strong>Expiration de l’invitation :</strong> {{expiresAtText}}<br>
        <strong>Accès du délégué valable jusqu’au :</strong> {{validToText}}
      </p>

      <h3>Étapes requises</h3>
      <ol>
        <li>
          Si vous n’avez pas encore de compte MSI, ouvrez d’abord la page de connexion MSI :
          <br><a href="https://www.myspecialinvitation.com/login.html">https://www.myspecialinvitation.com/login.html</a>
        </li>
        <li>Connectez-vous à MSI QR avec la <strong>même adresse e-mail</strong> que celle à laquelle cette invitation a été envoyée.</li>
        <li>Continuez depuis la page d’invitation et acceptez l’invitation.</li>
      </ol>

      <p>
        <a href="{{landingUrl}}" style="display:inline-block;padding:10px 16px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;">
          Ouvrir l’invitation du délégué
        </a>
      </p>

      <p>Si le bouton ne fonctionne pas, utilisez ce lien :</p>
      <p><a href="{{landingUrl}}">{{landingUrl}}</a></p>

      <p>Si vous ne vous attendiez pas à cette invitation, vous pouvez ignorer cet e-mail.</p>
    </div>
  `
}



  },


  he: {
    scanner_activation: {
     subject: "MSI QR הופעל -{{entitlementId}}",
      html: `
        <p>שלום,</p>

        <p>שלך<strong>MSI QR</strong>הגישה הופעלה.</p>

        <table cellpadding="6" cellspacing="0" style="border-collapse:collapse;">
        <tr><td><strong>מזהה זכאות</strong></td><td>{{entitlementId}}</td></tr>
        <tr><td><strong>לְתַכְנֵן</strong></td><td>{{planLabel}}</td></tr>
        <tr><td><strong>קצבת סריקה</strong></td><td>{{scanAllowance}}</td></tr>
        <tr><td><strong>מושבי נציגים</strong></td><td>{{maxDelegateSeats}}</td></tr>
        <tr><td><strong>תקף עד</strong></td><td>{{validTo}}</td></tr>
        <tr><td><strong>היקף הגישה</strong></td><td>{{scopeId}}</td></tr>
        </table>

        <p>
        <a href="{{scannerUrl}}">פתח את הסורק</a><br/>
        <a href="{{delegatesUrl}}">ניהול נציגים פתוח</a>
        </p>

        <p style="font-size:13px;color:#475569;">
        Stripe נשאר שולח קבלת התשלום הרשמי עבור תשלומי כרטיס אשראי. אימייל MSI זה מאשר את הפעלת השירות.
        </p>

        <p>בברכה,<br/>ההזמנה המיוחדת שלי</p>
        `


    },


 scanner_delegate_invite: {
  subject: "הזמנת נציג MSI QR Code",
  text: [
    "הוזמנת לפעול כנציג סריקה של MSI QR Code.",
    "",
    "חשבון מארח: {{ownerDisplay}}",
    "מזהה הזמנה: {{inviteId}}",
    "עמוד ההזמנה: {{landingUrl}}",
    "תוקף ההזמנה עד: {{expiresAtText}}",
    "גישת הנציג תקפה עד: {{validToText}}",
    "",
    "שלבים נדרשים:",
    "1. אם עדיין אין לך חשבון MSI, פתח תחילה את דף ההתחברות של MSI:",
    "   https://www.myspecialinvitation.com/login.html",
    "2. התחבר ל-MSI QR עם אותה כתובת דוא\"ל שאליה נשלחה ההזמנה הזו.",
    "3. המשך מעמוד ההזמנה וקבל את ההזמנה.",
    "",
    "אם לא ציפית להזמנה הזו, אפשר להתעלם מהאימייל הזה."
  ].join("\n"),
  html: `
    <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.5; color: #111;" dir="rtl">
      <h2>הזמנת נציג MSI QR Code</h2>
      <p>הוזמנת לפעול כנציג סריקה של <strong>MSI QR Code</strong>.</p>

      <p>
        <strong>חשבון מארח:</strong> {{ownerDisplay}}<br>
        <strong>מזהה הזמנה:</strong> {{inviteId}}<br>
        <strong>תוקף ההזמנה עד:</strong> {{expiresAtText}}<br>
        <strong>גישת הנציג תקפה עד:</strong> {{validToText}}
      </p>

      <h3>שלבים נדרשים</h3>
      <ol>
        <li>
          אם עדיין אין לך חשבון MSI, פתח תחילה את דף ההתחברות של MSI:
          <br><a href="https://www.myspecialinvitation.com/login.html">https://www.myspecialinvitation.com/login.html</a>
        </li>
        <li>התחבר ל-MSI QR עם <strong>אותה כתובת דוא"ל</strong> שאליה נשלחה ההזמנה הזו.</li>
        <li>המשך מעמוד ההזמנה וקבל את ההזמנה.</li>
      </ol>

      <p>
        <a href="{{landingUrl}}" style="display:inline-block;padding:10px 16px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;">
          פתיחת הזמנת נציג
        </a>
      </p>

      <p>אם הכפתור לא עובד, השתמש בקישור הזה:</p>
      <p><a href="{{landingUrl}}">{{landingUrl}}</a></p>

      <p>אם לא ציפית להזמנה הזו, אפשר להתעלם מהאימייל הזה.</p>
    </div>
  `
}


  },




  it: {
    scanner_activation: {
      subject: "MSI QR attivato - {{entitlementId}}",
      html: `
        <p>Ciao,</p>

        <p>Il tuo accesso a <strong>MSI QR</strong> è stato attivato.</p>

        <table cellpadding="6" cellspacing="0" style="border-collapse:collapse;">
          <tr><td><strong>ID abilitazione</strong></td><td>{{entitlementId}}</td></tr>
          <tr><td><strong>Piano</strong></td><td>{{planLabel}}</td></tr>
          <tr><td><strong>Scansioni incluse</strong></td><td>{{scanAllowance}}</td></tr>
          <tr><td><strong>Posti delegati</strong></td><td>{{maxDelegateSeats}}</td></tr>
          <tr><td><strong>Valido fino al</strong></td><td>{{validTo}}</td></tr>
          <tr><td><strong>Ambito accesso</strong></td><td>{{scopeId}}</td></tr>
        </table>

        <p>
          <a href="{{scannerUrl}}">Apri Scanner</a><br/>
          <a href="{{delegatesUrl}}">Apri Gestione Delegati</a>
        </p>

        <p style="font-size:13px;color:#475569;">
          Stripe resta il mittente ufficiale della ricevuta di pagamento con carta. Questa email MSI conferma l’attivazione del servizio.
        </p>

        <p>Cordiali saluti,<br/>MySpecialInvitation</p>
      `
    },


    scanner_delegate_invite: {
  subject: "Invito delegato MSI QR Code",
  text: [
    "Sei stato invitato ad agire come delegato di scansione MSI QR Code.",
    "",
    "Account host: {{ownerDisplay}}",
    "ID invito: {{inviteId}}",
    "Pagina invito: {{landingUrl}}",
    "Scadenza invito: {{expiresAtText}}",
    "Accesso delegato valido fino a: {{validToText}}",
    "",
    "Passaggi richiesti:",
    "1. Se non hai ancora un account MSI, apri prima la pagina di accesso MSI:",
    "   https://www.myspecialinvitation.com/login.html",
    "2. Accedi a MSI QR con lo stesso indirizzo email a cui è stato inviato questo invito.",
    "3. Continua dalla pagina dell’invito e accetta l’invito.",
    "",
    "Se non ti aspettavi questo invito, puoi ignorare questa email."
  ].join("\n"),
  html: `
    <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.5; color: #111;">
      <h2>Invito delegato MSI QR Code</h2>
      <p>Sei stato invitato ad agire come <strong>delegato di scansione MSI QR Code</strong>.</p>

      <p>
        <strong>Account host:</strong> {{ownerDisplay}}<br>
        <strong>ID invito:</strong> {{inviteId}}<br>
        <strong>Scadenza invito:</strong> {{expiresAtText}}<br>
        <strong>Accesso delegato valido fino a:</strong> {{validToText}}
      </p>

      <h3>Passaggi richiesti</h3>
      <ol>
        <li>
          Se non hai ancora un account MSI, apri prima la pagina di accesso MSI:
          <br><a href="https://www.myspecialinvitation.com/login.html">https://www.myspecialinvitation.com/login.html</a>
        </li>
        <li>Accedi a MSI QR con lo <strong>stesso indirizzo email</strong> a cui è stato inviato questo invito.</li>
        <li>Continua dalla pagina dell’invito e accetta l’invito.</li>
      </ol>

      <p>
        <a href="{{landingUrl}}" style="display:inline-block;padding:10px 16px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;">
          Apri invito delegato
        </a>
      </p>

      <p>Se il pulsante non funziona, usa questo link:</p>
      <p><a href="{{landingUrl}}">{{landingUrl}}</a></p>

      <p>Se non ti aspettavi questo invito, puoi ignorare questa email.</p>
    </div>
  `
}


  },


  ja: {
    scanner_activation: {
      subject: "MSI QR が有効化されました -{{entitlementId}}",
      html: `
<p>こんにちは、</p>

<p>あなたの <strong>MSI QR</strong>アクセスが有効になりました。</p>

<table cellpadding="6" cellspacing="0" style="border-collapse:collapse;">
<tr><td><strong>資格ID</strong></td><td>{{entitlementId}}</td></tr>
<tr><td><strong>プラン</strong></td><td>{{planLabel}}</td></tr>
<tr><td><strong>スキャン許容量</strong></td><td>{{scanAllowance}}</td></tr>
<tr><td><strong>代表席</strong></td><td>{{maxDelegateSeats}}</td></tr>
<tr><td><strong>有効</strong></td><td>{{validTo}}</td></tr>
<tr><td><strong>アクセス範囲</strong></td><td>{{scopeId}}</td></tr>
</table>

<p>
<a href="{{scannerUrl}}">オープンスキャナー</a><br/>
<a href="{{delegatesUrl}}">オープンデリゲート管理</a>
</p>

<p style="font-size:13px;color:#475569;">
Stripeは、カード決済における公式の領収書送信元です。このMSIメールは、サービスの有効化を確認するものです。
</p>

<p>よろしくお願いします、<br/>私の特別な招待状</p>

`


    },

 scanner_delegate_invite: {
  subject: "MSI QR 代理招待",
  text: [
    "あなたは MSI QR のスキャン代理として招待されました。",
    "",
    "ホストアカウント: {{ownerDisplay}}",
    "招待ID: {{inviteId}}",
    "招待ページ: {{landingUrl}}",
    "招待の有効期限: {{expiresAtText}}",
    "代理アクセス有効期限: {{validToText}}",
    "",
    "必要な手順:",
    "1. まだ MSI アカウントをお持ちでない場合は、まず MSI ログインページを開いてください:",
    "   https://www.myspecialinvitation.com/login.html",
    "2. この招待が送信されたのと同じメールアドレスで MSI QR にログインしてください。",
    "3. 招待ページから続行し、招待を承認してください。",
    "",
    "この招待に心当たりがない場合は、このメールを無視してください。"
  ].join("\n"),
  html: `
    <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.5; color: #111;">
      <h2>MSI QR 代理招待</h2>
      <p>あなたは <strong>MSI QR</strong> のスキャン代理として招待されました。</p>

      <p>
        <strong>ホストアカウント:</strong> {{ownerDisplay}}<br>
        <strong>招待ID:</strong> {{inviteId}}<br>
        <strong>招待の有効期限:</strong> {{expiresAtText}}<br>
        <strong>代理アクセス有効期限:</strong> {{validToText}}
      </p>

      <h3>必要な手順</h3>
      <ol>
        <li>
          まだ MSI アカウントをお持ちでない場合は、まず MSI ログインページを開いてください:
          <br><a href="https://www.myspecialinvitation.com/login.html">https://www.myspecialinvitation.com/login.html</a>
        </li>
        <li>この招待が送信された<strong>同じメールアドレス</strong>で MSI QR にログインしてください。</li>
        <li>招待ページから続行し、招待を承認してください。</li>
      </ol>

      <p>
        <a href="{{landingUrl}}" style="display:inline-block;padding:10px 16px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;">
          代理招待を開く
        </a>
      </p>

      <p>ボタンが機能しない場合は、次のリンクを使用してください:</p>
      <p><a href="{{landingUrl}}">{{landingUrl}}</a></p>

      <p>この招待に心当たりがない場合は、このメールを無視してください。</p>
    </div>
  `
}



  },


  ru: {
    scanner_activation: {
      subject: "Код MSI активирован {{entitlementId}}",
      html: `
<p>Привет,</p>

<p>Твой <strong>MSI QR</strong>Доступ активирован.</p>

<table cellpadding="6" cellspacing="0" style="border-collapse:collapse;">
<tr><td><strong>Идентификатор права доступа</strong></td><td>{{entitlementId}}</td></tr>
<tr><td><strong>План</strong></td><td>{{planLabel}}</td></tr>
<tr><td><strong>Разрешение на сканирование</strong></td><td>{{scanAllowance}}</td></tr>
<tr><td><strong>Места для делегатов</strong></td><td>{{maxDelegateSeats}}</td></tr>
<tr><td><strong>Действительно для</strong></td><td>{{validTo}}</td></tr>
<tr><td><strong>Область доступа</strong></td><td>{{scopeId}}</td></tr>
</table>

<p>
<a href="{{scannerUrl}}">Открытый сканер</a><br/>
<a href="{{delegatesUrl}}">Управление открытыми делегатами</a>
</p>

<p style="font-size:13px;color:#475569;">
Stripe остается официальным отправителем квитанций об оплате картами. Это электронное письмо от MSI подтверждает активацию услуги.
</p>

<p>С наилучшими пожеланиями,<br/>Моё Специальное Приглашение</p>

`

    },


 scanner_delegate_invite: {
  subject: "Приглашение делегата MSI QR Code",
  text: [
    "Вы были приглашены в качестве делегата по сканированию MSI QR Code.",
    "",
    "Аккаунт хоста: {{ownerDisplay}}",
    "ID приглашения: {{inviteId}}",
    "Страница приглашения: {{landingUrl}}",
    "Срок действия приглашения: {{expiresAtText}}",
    "Доступ делегата действителен до: {{validToText}}",
    "",
    "Необходимые шаги:",
    "1. Если у вас ещё нет аккаунта MSI, сначала откройте страницу входа MSI:",
    "   https://www.myspecialinvitation.com/login.html",
    "2. Войдите в MSI QR, используя тот же адрес электронной почты, на который было отправлено это приглашение.",
    "3. Перейдите на страницу приглашения и примите приглашение.",
    "",
    "Если вы не ожидали это приглашение, можете проигнорировать это письмо."
  ].join("\n"),
  html: `
    <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.5; color: #111;">
      <h2>Приглашение делегата MSI QR Code</h2>
      <p>Вы были приглашены в качестве <strong>делегата по сканированию MSI QR Code</strong>.</p>

      <p>
        <strong>Аккаунт хоста:</strong> {{ownerDisplay}}<br>
        <strong>ID приглашения:</strong> {{inviteId}}<br>
        <strong>Срок действия приглашения:</strong> {{expiresAtText}}<br>
        <strong>Доступ делегата действителен до:</strong> {{validToText}}
      </p>

      <h3>Необходимые шаги</h3>
      <ol>
        <li>
          Если у вас ещё нет аккаунта MSI, сначала откройте страницу входа MSI:
          <br><a href="https://www.myspecialinvitation.com/login.html">https://www.myspecialinvitation.com/login.html</a>
        </li>
        <li>Войдите в MSI QR, используя <strong>тот же адрес электронной почты</strong>, на который было отправлено это приглашение.</li>
        <li>Перейдите на страницу приглашения и примите приглашение.</li>
      </ol>

      <p>
        <a href="{{landingUrl}}" style="display:inline-block;padding:10px 16px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;">
          Открыть приглашение делегата
        </a>
      </p>

      <p>Если кнопка не работает, используйте эту ссылку:</p>
      <p><a href="{{landingUrl}}">{{landingUrl}}</a></p>

      <p>Если вы не ожидали это приглашение, можете проигнорировать это письмо.</p>
    </div>
  `
}



  },


  sw: {
    scanner_activation: {
      subject: "MSI QR imewashwa -{{entitlementId}}",
      html: `
<p>Habari,</p>

<p>Yako<strong>MSI QR</strong>ufikiaji umewezeshwa.</p>

<table cellpadding="6" cellspacing="0" style="border-collapse:collapse;">
<tr><td><strong>Kitambulisho cha Haki</strong></td><td>{{entitlementId}}</td></tr>
<tr><td><strong>Mpango</strong></td><td>{{planLabel}}</td></tr>
<tr><td><strong>Posho ya kuchanganua</strong></td><td>{{scanAllowance}}</td></tr>
<tr><td><strong>Viti vya wajumbe</strong></td><td>{{maxDelegateSeats}}</td></tr>
<tr><td><strong>Halali kwa</strong></td><td>{{validTo}}</td></tr>
<tr><td><strong>Upeo wa ufikiaji</strong></td><td>{{scopeId}}</td></tr>
</table>

<p>
<a href="{{scannerUrl}}">Fungua Kichanganuzi</a><br/>
<a href="{{delegatesUrl}}">Usimamizi wa Wajumbe Wazi</a>
</p>

<p style="font-size:13px;color:#475569;">
Stripe inasalia kuwa mtumaji rasmi wa risiti ya malipo kwa malipo ya kadi. Barua pepe hii ya MSI inathibitisha uanzishaji wa huduma.
</p>

<p>Salamu zangu njema,<br/>Mwaliko Wangu Maalum</p>
`

    },

scanner_delegate_invite: {
  subject: "Mwaliko wa mjumbe wa MSI QR Code",
  text: [
    "Umealikwa kufanya kazi kama mjumbe wa uchanganuzi wa MSI QR Code.",
    "",
    "Akaunti ya mwenyeji: {{ownerDisplay}}",
    "Kitambulisho cha mwaliko: {{inviteId}}",
    "Ukurasa wa mwaliko: {{landingUrl}}",
    "Mwaliko unaisha: {{expiresAtText}}",
    "Upatikanaji wa mjumbe ni halali hadi: {{validToText}}",
    "",
    "Hatua zinazohitajika:",
    "1. Ikiwa bado huna akaunti ya MSI, fungua kwanza ukurasa wa kuingia wa MSI:",
    "   https://www.myspecialinvitation.com/login.html",
    "2. Ingia kwenye MSI QR ukitumia anwani ile ile ya barua pepe ambayo mwaliko huu ulitumwa.",
    "3. Endelea kutoka ukurasa wa mwaliko na ukubali mwaliko.",
    "",
    "Ikiwa hukutarajia mwaliko huu, unaweza kupuuza barua pepe hii."
  ].join("\n"),
  html: `
    <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.5; color: #111;">
      <h2>Mwaliko wa mjumbe wa MSI QR Code</h2>
      <p>Umealikwa kufanya kazi kama <strong>mjumbe wa uchanganuzi wa MSI QR Code</strong>.</p>

      <p>
        <strong>Akaunti ya mwenyeji:</strong> {{ownerDisplay}}<br>
        <strong>Kitambulisho cha mwaliko:</strong> {{inviteId}}<br>
        <strong>Mwaliko unaisha:</strong> {{expiresAtText}}<br>
        <strong>Upatikanaji wa mjumbe ni halali hadi:</strong> {{validToText}}
      </p>

      <h3>Hatua zinazohitajika</h3>
      <ol>
        <li>
          Ikiwa bado huna akaunti ya MSI, fungua kwanza ukurasa wa kuingia wa MSI:
          <br><a href="https://www.myspecialinvitation.com/login.html">https://www.myspecialinvitation.com/login.html</a>
        </li>
        <li>Ingia kwenye MSI QR ukitumia <strong>anwani ile ile ya barua pepe</strong> ambayo mwaliko huu ulitumwa.</li>
        <li>Endelea kutoka ukurasa wa mwaliko na ukubali mwaliko.</li>
      </ol>

      <p>
        <a href="{{landingUrl}}" style="display:inline-block;padding:10px 16px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;">
          Fungua mwaliko wa mjumbe
        </a>
      </p>

      <p>Ikiwa kitufe hakifanyi kazi, tumia kiungo hiki:</p>
      <p><a href="{{landingUrl}}">{{landingUrl}}</a></p>

      <p>Ikiwa hukutarajia mwaliko huu, unaweza kupuuza barua pepe hii.</p>
    </div>
  `
}

}
};


function normalizeEmailLanguage(input) {
  const raw = String(input || "en").trim().toLowerCase();
  const base = raw.split("-")[0];
  return EMAIL_TEMPLATES[base] ? base : "en";
}

function renderTemplate(template, vars = {}) {
  return String(template || "").replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    return String(vars[key] ?? "");
  });
}

function getEmailTemplate(kind, language) {
  const lang = normalizeEmailLanguage(language);
  const tpl = EMAIL_TEMPLATES[lang]?.[kind] || EMAIL_TEMPLATES.en?.[kind];
  if (!tpl) {
    throw new Error(`Missing email template: ${kind}`);
  }

  return {
  lang,
  ...tpl
};
}

module.exports = {
  EMAIL_TEMPLATES,
  normalizeEmailLanguage,
  renderTemplate,
  getEmailTemplate
};