<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<select id="languageSwitcher">
    <option value="en">English</option>
    <option value="fr">Français</option>
    <option value="de">German</option>
    <option value="it">Italian</option>
    <option value="es">Spanish</option>
    <option value="cn">Chinese</option>
    <option value="jp">Japanese</option>
    <option value="ar">Arabic</option>
    <option value="ru">Russian</option>
    <option value="sw">Swahili</option>
    </select>
<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
<style>
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: Arial;
}

/* The grid: Four equal columns that floats next to each other */
.column {
  float: left;
  width: 25%;
  height: 25%;
  padding: 10px;
}

/* Style the images inside the grid */
.column img {
  opacity: 0.8; 
  cursor: pointer; 
}

.column img:hover {
  opacity: 1;
}

/* Clear floats after the columns */
.row:after {
  content: "";
  display: table;
  clear: both;
}

/* The expanding image container */
.container {
  position:static;
  display: none;
}

/* Expanding image text */
#imgtext {
  position: absolute;
  bottom: 15px;
  left: 15px;
  color: white;
  font-size: 20px;
}

/* Closable button inside the expanded image */
.closebtn {
  position: absolute;
  top: 10px;
  right: 15px;
  color: white;
  font-size: 35px;
  cursor: pointer;
}
.row {
  display: flex; /* Makes the row a flex container */
  overflow-x: auto; /* Allows horizontal scrolling */
  white-space: nowrap; /* Prevents wrapping to the next line */
}

.column {
  flex: 0 0 auto; /* Prevents columns from shrinking or stretching */
  width:180px; /* Adjust width as needed, could also be set to "auto" */
  padding: 10px;
}

.column img {
  width: 150px; /* Set a fixed width for the images */
  opacity: 0.8;
  cursor: pointer;
}

.column img:hover {
  opacity: 1;
}
   
   /* :::::::::::-Text line  breaker-::::::::::::::::::::*/
h4 {
  max-width: 50ch; /* Limits text width to approximately 50 characters */
  word-wrap: break-word; /* Ensures words wrap within max-width */
  overflow-wrap: break-word; /* Alternative for better browser support */
  white-space: normal; /* Allows wrapping */
}

  /* :::::::::::-Text highlighter-::::::::::::::::::::*/

code {
  font-family: Consolas,"courier new";
  color: rgb(9, 170, 184);
  background-color: #eaecee;
  padding: 2px;
  font-size: 105%;
}

h3 {
  color:rgba(8, 102, 197, 0.97);
  font-size: 150%;
   }



/* :::::::::::- Button features-:::::::::::*/

.button {
  border: none;
  color: white;
  padding: 16px 32px;
  text-align: center;
  text-decoration: none;
  display: inline-block;
  font-size: 16px;
  margin: 4px 2px;
  transition-duration: 0.4s;
  cursor: pointer;
}

.button1 {
  background-color: white; 
  color: black; 
  border: 2px solid #04AA6D;
}

.button1:hover {
  background-color: #04AA6D;
  color: white;
}

.button2 {
  background-color: LightSteelBlue; 
  color: black; 
  border: 2px solid #008CBA;
}

.button2:hover {
  background-color: #008CBA;
  color: white;
}

/* ::::::::- Button features end-::::::::*/



</style>
</head>
<body>
<div> 
<div style="text-align:center">
  <h1 data-i18n="PrvtInv">PRIVATE INVITATIONS</h1>
  <p data-i18n="PrvtInvtClik">Click on your interest for more details:</p>
</div>

<div class="row">
  <div class="column">
    <img src="https://drive.google.com/thumbnail?id=1SuDOrjy5emdXqqxbHDNl1I-3sE9I9M3s" alt="


<h2 data-i18n='CurntVw'>You are currently viewing: Wedding Invitation Deliverables:</h2>
<ul style='list-style-type:circle'>
<li><h4 data-i18n='Chsinvi'>Choose invitation design from available templates.</h4></li>
<p>
<li><h4 data-i18n='PicUpld'>Upload the wedding picture.</h4></li>
<li>
<h4 data-i18n='Invipslz'>You can choose from personalized (<code>{{option}}</code>invitees' names on invitations, 2-100 or more invitations) 
or plain no-name invitation for all (1 invitation).</h4>
</li>
<p>
<li><h4 data-i18n='Svthdate'>Free <code>{{option}}</code>'Save the Date'website announcement link (by our partner, 
www. announceitonline.com) to share with your future guests.
</h4></li>
<p>
<li><h4 data-i18n='Weblnk'>A <code>{{option}}</code> dedicated websitelink for your event, 
with your wedding storytelling (authored by you), location maps, 
and location pictures (through geolocalisation, if possible).
</h4></li>
<p>
<li><h4 data-i18n='Invtupdt'><code>{{option}}</code> Keep invitees updated(if they are registered) about eventual changes until 1 week before the event date.</h4>
</li>
<p>
<li><h4 data-i18n='Rvpmail'>RSVP form: <code>{{option}}</code>Guests attendance confirmation (if they want). 
Directly to your email.</h4>
</li>
<p>
<li><h4 data-i18n='AnlyDbrd'><code>{{option}}</code>Event analysis dashboard few days before, and after event (depends on guests feedback)
</h4>
</li>

<h3 data-i18n='LstbFmst'>::::Last but Foremost::::</h3>

<p>

<li><h4 data-i18n='DcdPay'>You <code>{{option}}</code>decide—pay, only if it wows you!. 24 hours after presentation.</h4>
</li>
</ul>" 


onclick="myFunctionB(this);">
    <h4 data-i18n="Weddng">WEDDING</h4>
  </div>
  <div class="column">
    <img src="https://drive.google.com/thumbnail?id=1n-k1cs8gNwMegPm2ZE_EAyWBad3zlbnS" alt="


<h2 data-i18n='CurntVw'>You are currently viewing: Birthday Invitation Deliverables:</h2>
<ul style='list-style-type:circle'>
<li><h4 data-i18n='Chsinvi'>Choose invitation design from available templates.</h4></li>
<p>
<li><h4 data-i18n='PicUpld'>Upload the wedding picture.</h4></li>
<li>
<h4 data-i18n='Invipslz'>You can choose from personalized (<code>invitees' names on invitations</code>, 2-100 or more invitations) 
or plain no-name invitation for all (1 invitation).</h4>
</li>
<p>
<li><h4 data-i18n='Svthdate'>Free <code>'Save the Date'</code> website announcement link (by our partner, 
www. announceitonline.com) to share with your future guests.
</h4></li>
<p>
<li><h4 data-i18n='Weblnk'>A <code>dedicated website</code> link for your event, 
with your wedding storytelling (authored by you), location maps, 
and location pictures (through geolocalisation, if possible).
</h4></li>
<p>
<li><h4 data-i18n='Invtupdt'><code>Keep invitees updated</code> on eventual changes (till 1 week before the event date).</h4>
</li>
<p>
<li><h4 data-i18n='Rvpmail'>RSVP form: <code>Guests attendance confirmation</code> (if they want). 
Directly to your email.</h4>
</li>
<p>
<li><h4 data-i18n='AnlyDbrd'><code>Event analysis dashboard</code> few days before, and after event (depends on guests feedback)
</h4>
</li>

<h3 data-i18n='LstbFmst'>::::Last but Foremost::::</h3>

<p>

<li><h4 data-i18n='DcdPay'>You <code>decide—pay, only if it wows you!</code>. 24 hours after presentation.</h4>
</li>
</ul>" 


onclick="myFunctionB(this);">
    <h4 data-i18n="Bday">BIRTHDAY</h4>
  </div>
  <div class="column">
    <img src="https://drive.google.com/thumbnail?id=1Qx9UMsr8ZyRA3XlDcvcOWSEQ21xxZ4h9" alt="




<h2 data-i18n='CurntVw'>You are currently viewing: Private Party Deliverables:</h2>
<ul style='list-style-type:circle'>
<li><h4 data-i18n='Chsinvi'>Choose invitation design from available templates.</h4></li>
<p>
<li><h4 data-i18n='PicUpld'>Upload the wedding picture.</h4></li>
<li>
<h4 data-i18n='Invipslz'>You can choose from personalized (<code>invitees' names on invitations</code>, 2-100 or more invitations) 
or plain no-name invitation for all (1 invitation).</h4>
</li>
<p>
<li><h4 data-i18n='Svthdate'>Free <code>'Save the Date'</code> website announcement link (by our partner, 
www. announceitonline.com) to share with your future guests.
</h4></li>
<p>
<li><h4 data-i18n='Weblnk'>A <code>dedicated website</code> link for your event, 
with your wedding storytelling (authored by you), location maps, 
and location pictures (through geolocalisation, if possible).
</h4></li>
<p>
<li><h4 data-i18n='Invtupdt'><code>Keep invitees updated</code> (if they are registered) about eventual changes until 1 week before the event date.</h4>
</li>
<p>
<li><h4 data-i18n='Rvpmail'>RSVP form: <code>Guests attendance confirmation</code> (if they want). 
Directly to your email.</h4>
</li>
<p>
<li><h4 data-i18n='AnlyDbrd'><code>Event analysis dashboard</code> few days before, and after event (depends on guests feedback)
</h4>
</li>

<h3 data-i18n='LstbFmst'>::::Last but Foremost::::</h3>

<p>

<li><h4 data-i18n='DcdPay'>You <code>decide—pay, only if it wows you!</code>. 24 hours after presentation.</h4>
</li>
</ul>" 





 onclick="myFunctionB(this);">
    <h4 data-i18n="Prvt">PRIVATE<br>PARTY</h4>
  </div>
  <div class="column">
    <img src="https://drive.google.com/thumbnail?id=18uxTgIMblsUGkO0lbSVXgE44cXVDEY0S" alt="


<h2 data-i18n='CurntVw'>You are currently viewing: Club Party Invitation Deliverables:</h2>
<ul style='list-style-type:circle'>
<li><h4 data-i18n='Chsinvi'>Choose invitation design from available templates.</h4></li>
<p>
<li><h4 data-i18n='PicUpld'>Upload the wedding picture.</h4></li>
<li>
<h4 data-i18n='Invipslz'>You can choose from personalized (<code>invitees' names on invitations</code>, 2-100 or more invitations) 
or plain no-name invitation for all (1 invitation).</h4>
</li>
<p>
<li><h4 data-i18n='Svthdate'>Free <code>'Save the Date'</code> website announcement link (by our partner, 
www. announceitonline.com) to share with your future guests.
</h4></li>
<p>
<li><h4 data-i18n='Weblnk'>A <code>dedicated website</code> link for your event, 
with your wedding storytelling (authored by you), location maps, 
and location pictures (through geolocalisation, if possible).
</h4></li>
<p>
<li><h4 data-i18n='Invtupdt'><code>Keep invitees updated</code> (if they are registered) about eventual changes until 1 week before the event date.</h4>
</li>
<p>
<li><h4 data-i18n='Rvpmail'>RSVP form: <code>Guests attendance confirmation</code> (if they want). 
Directly to your email.</h4>
</li>
<p>
<li><h4 data-i18n='AnlyDbrd'><code>Event analysis dashboard</code> few days before, and after event (depends on guests feedback)
</h4>
</li>

<h3 data-i18n='LstbFmst'>::::Last but Foremost::::</h3>

<p>

<li><h4 data-i18n='DcdPay'>You <code>decide—pay, only if it wows you!</code>. 24 hours after presentation.</h4>
</li>
</ul>" 




onclick="myFunctionB(this);">
    <h4 data-i18n="Club">CLUB<br>PARTY</h4>
  </div>
  <div class="column">
    <img src="https://drive.google.com/thumbnail?id=1H1QF35RN11GPPirFzoDkHk-nhwG9h95C" alt="



<h2 data-i18n='CurntVw'>You are currently viewing: Anniversary Invitation Deliverables:</h2>
<ul style='list-style-type:circle'>
<li><h4 data-i18n='Chsinvi'>Choose invitation design from available templates.</h4></li>
<p>
<li><h4 data-i18n='PicUpld'>Upload the wedding picture.</h4></li>
<li>
<h4 data-i18n='Invipslz'>You can choose from personalized (<code>invitees' names on invitations</code>, 2-100 or more invitations) 
or plain no-name invitation for all (1 invitation).</h4>
</li>
<p>
<li><h4 data-i18n='Svthdate'>Free <code>'Save the Date'</code> website announcement link (by our partner, 
www. announceitonline.com) to share with your future guests.
</h4></li>
<p>
<li><h4 data-i18n='Weblnk'>A <code>dedicated website</code> link for your event, 
with your wedding storytelling (authored by you), location maps, 
and location pictures (through geolocalisation, if possible).
</h4></li>
<p>
<li><h4 data-i18n='Invtupdt'><code>Keep invitees updated</code> (if they are registered) about eventual changes until 1 week before the event date.</h4>
</li>
<p>  
<li><h4 data-i18n='Rvpmail'>RSVP form: <code>Guests attendance confirmation</code> (if they want). 
Directly to your email.</h4>
</li>
<p>
<li><h4 data-i18n='AnlyDbrd'><code>Event analysis dashboard</code> few days before, and after event (depends on guests feedback)
</h4>
</li>

<h3 data-i18n='LstbFmst'>::::Last but Foremost::::</h3>

<p>

<li><h4 data-i18n='DcdPay'>You <code>decide—pay, only if it wows you!</code>. 24 hours after presentation.</h4>
</li>
</ul>" 


onclick="myFunctionB(this);">
    <h4 data-i18n="Annvsy">ANNIVERSARY</h4>
  </div>
  <div class="column">
    <img src="https://drive.google.com/thumbnail?id=1GgI3XifFRVfoqTTyHHcuV7tVwob3AFx5" alt="



<h2 data-i18n='CurntVw'>You are currently viewing: Christian Ceremony Invitation Deliverables:</h2>
<ul style='list-style-type:circle'>
<li><h4 data-i18n='Chsinvi'>Choose invitation design from available templates.</h4></li>
<p>
<li><h4 data-i18n='PicUpld'>Upload the wedding picture.</h4></li>
<li>
<h4 data-i18n='Invipslz'>You can choose from personalized (<code>invitees' names on invitations</code>, 2-100 or more invitations) 
or plain no-name invitation for all (1 invitation).</h4>
</li>
<p>
<li><h4 data-i18n='Svthdate'>Free <code>'Save the Date'</code> website announcement link (by our partner, 
www. announceitonline.com) to share with your future guests.
</h4></li>
<p>
<li><h4 data-i18n='Weblnk'>A <code>dedicated website</code> link for your event, 
with your wedding storytelling (authored by you), location maps, 
and location pictures (through geolocalisation, if possible).
</h4></li>
<p>
<li><h4 data-i18n='Invtupdt'><code>Keep invitees updated</code> (if they are registered) about eventual changes until 1 week before the event date.</h4>
</li>
<p>
<li><h4 data-i18n='Rvpmail'>RSVP form: <code>Guests attendance confirmation</code> (if they want). 
Directly to your email.</h4>
</li>
<p>
<li><h4 data-i18n='AnlyDbrd'><code>Event analysis dashboard</code> few days before, and after event (depends on guests feedback)
</h4>
</li>

<h3 data-i18n='LstbFmst'>::::Last but Foremost::::</h3>

<p>

<li><h4 data-i18n='DcdPay'>You <code>decide—pay, only if it wows you!</code>. 24 hours after presentation.</h4>
</li>
</ul>" 
  




onclick="myFunctionB(this);">
    <h4 data-i18n="Chrtn">CHRISTIAN<br>CEREMONY</h4>
  </div>
    <div class="column">
    <img src="https://drive.google.com/thumbnail?id=1TrWCfOF5nLR38hXOeTT1cLpD94YyTRxF" alt="





<h2 data-i18n='CurntVw'>You are currently viewing: Muslim Ceremony Invitation Deliverables:</h2>
<ul style='list-style-type:circle'>
<li><h4 data-i18n='Chsinvi'>Choose invitation design from available templates.</h4></li>
<p>
<li><h4 data-i18n='PicUpld'>Upload the wedding picture.</h4></li>
<li>
<h4 data-i18n='Invipslz'>You can choose from personalized (<code>invitees' names on invitations</code>, 2-100 or more invitations) 
or plain no-name invitation for all (1 invitation).</h4>
</li>
<p>
<li><h4 data-i18n='Svthdate'>Free <code>'Save the Date'</code> website announcement link (by our partner, 
www. announceitonline.com) to share with your future guests.
</h4></li>
<p>
<li><h4 data-i18n='Weblnk'>A <code>dedicated website</code> link for your event, 
with your wedding storytelling (authored by you), location maps, 
and location pictures (through geolocalisation, if possible).
</h4></li>
<p>
<li><h4 data-i18n='Invtupdt'><code>Keep invitees updated</code> (if they are registered) about eventual changes until 1 week before the event date.</h4>
</li>
<p>  
<li><h4 data-i18n='Rvpmail'>RSVP form: <code>Guests attendance confirmation</code> (if they want). 
Directly to your email.</h4>
</li>
<p>
<li><h4 data-i18n='AnlyDbrd'><code>Event analysis dashboard</code> few days before, and after event (depends on guests feedback)
</h4>
</li>

<h3 data-i18n='LstbFmst'>::::Last but Foremost::::</h3>

<p>

<li><h4 data-i18n='DcdPay'>You <code>decide—pay, only if it wows you!</code>. 24 hours after presentation.</h4>
</li>
</ul>" 
 




onclick="myFunctionB(this);">
    <h4 data-i18n="Muslm">MUSLIM<br>CEREMONY</h4>
  </div>
  <div class="column">
    <img src="https://drive.google.com/thumbnail?id=1WIyY01DCFUtjW2vHTgcwCfbyg9N1SmNv" alt="




<h2 data-i18n='CurntVw'>You are currently viewing: Judea Ceremony Invitation Deliverables:</h2>
<ul style='list-style-type:circle'>
<li><h4 data-i18n='Chsinvi'>Choose invitation design from available templates.</h4></li>
<p>
<li><h4 data-i18n='PicUpld'>Upload the wedding picture.</h4></li>
<li>
<h4 data-i18n='Invipslz'>You can choose from personalized (<code>invitees' names on invitations</code>, 2-100 or more invitations) 
or plain no-name invitation for all (1 invitation).</h4>
</li>
<p>
<li><h4 data-i18n='Svthdate'>Free <code>'Save the Date'</code> website announcement link (by our partner, 
www. announceitonline.com) to share with your future guests.
</h4></li>
<p>
<li><h4 data-i18n='Weblnk'>A <code>dedicated website</code> link for your event, 
with your wedding storytelling (authored by you), location maps, 
and location pictures (through geolocalisation, if possible).
</h4></li>
<p>
  <li><h4 data-i18n='Invtupdt'><code>Keep invitees updated</code> (if they are registered) about eventual changes until 1 week before the event date.</h4>
</li>
<p> 
<li><h4 data-i18n='Rvpmail'>RSVP form: <code>Guests attendance confirmation</code> (if they want). 
Directly to your email.</h4>
</li>
<p>
<li><h4 data-i18n='AnlyDbrd'><code>Event analysis dashboard</code> few days before, and after event (depends on guests feedback)
</h4>
</li>

<h3 data-i18n='LstbFmst'>::::Last but Foremost::::</h3>

<p>

<li><h4 data-i18n='DcdPay'>You <code>decide—pay, only if it wows you!</code>. 24 hours after presentation.</h4>
</li>
</ul>" 


onclick="myFunctionB(this);">
    <h4 data-i18n="Jdea">JEWISH<br>CEREMONY</h4>
  </div>
    <div class="column">
    <img src="https://drive.google.com/thumbnail?id=1Lx6C6hARe5aVpNCotciy3bZF4sJYqbQJ" alt="



<h2 data-i18n='CurntVw'>You are currently viewing: Buddhist Ceremony Invitation Deliverables:</h2>
<ul style='list-style-type:circle'>
<li><h4 data-i18n='Chsinvi'>Choose invitation design from available templates.</h4></li>
<p>
<li><h4 data-i18n='PicUpld'>Upload the wedding picture.</h4></li>
<li>
<h4 data-i18n='Invipslz'>You can choose from personalized (<code>invitees' names on invitations</code>, 2-100 or more invitations) 
or plain no-name invitation for all (1 invitation).</h4>
</li>
<p>
<li><h4 data-i18n='Svthdate'>Free <code>'Save the Date'</code> website announcement link (by our partner, 
www. announceitonline.com) to share with your future guests.
</h4></li>
<p>
<li><h4 data-i18n='Weblnk'>A <code>dedicated website</code> link for your event, 
with your wedding storytelling (authored by you), location maps, 
and location pictures (through geolocalisation, if possible).
</h4></li>
<p>
  <li><h4 data-i18n='Invtupdt'><code>Keep invitees updated</code> (if they are registered) about eventual changes until 1 week before the event date.</h4>
</li>
<p> 
<li><h4 data-i18n='Rvpmail'>RSVP form: <code>Guests attendance confirmation</code> (if they want). 
Directly to your email.</h4>
</li>
<p>
<li><h4 data-i18n='AnlyDbrd'><code>Event analysis dashboard</code> few days before, and after event (depends on guests feedback)
</h4>
</li>

<h3 data-i18n='LstbFmst'>::::Last but Foremost::::</h3>

<p>

<li><h4 data-i18n='DcdPay'>You <code>decide—pay, only if it wows you!</code>. 24 hours after presentation.</h4>
</li>
</ul>" 
 


onclick="myFunctionB(this);">
    <h4 data-i18n="Budha">BUDDHIST<br>CEREMONY</h4>
  </div>
    <div class="column">
    <img src="https://drive.google.com/thumbnail?id=18qUMjopI2k5mj-ESR5ukHl2O1HlRGVb2" alt="




<h2 data-i18n='CurntVw'>You are currently viewing: Funeral Invitation Deliverables:</h2>
<ul style='list-style-type:circle'>
<li><h4 data-i18n='Chsinvi'>Choose invitation design from available templates.</h4></li>
<p>
<li><h4 data-i18n='PicUpld'>Upload the wedding picture.</h4></li>
<li>
<h4 data-i18n='Invipslz'>You can choose from personalized (<code>invitees' names on invitations</code>, 2-100 or more invitations) 
or plain no-name invitation for all (1 invitation).</h4>
</li>
<p>
<li><h4 data-i18n='Svthdate'>Free <code>'Save the Date'</code> website announcement link (by our partner, 
www. announceitonline.com) to share with your future guests.
</h4></li>
<p>
<li><h4 data-i18n='Weblnk'>A <code>dedicated website</code> link for your event, 
with your wedding storytelling (authored by you), location maps, 
and location pictures (through geolocalisation, if possible).
</h4></li>
<p>
  <li><h4 data-i18n='Invtupdt'><code>Keep invitees updated</code> (if they are registered) about eventual changes until 1 week before the event date.</h4>
</li>
<p> 
<li><h4 data-i18n='Rvpmail'>RSVP form: <code>Guests attendance confirmation</code> (if they want). 
Directly to your email.</h4>
</li>
<p>
<li><h4 data-i18n='AnlyDbrd'><code>Event analysis dashboard</code> few days before, and after event (depends on guests feedback)
</h4>
</li>

<h3 data-i18n='LstbFmst'>::::Last but Foremost::::</h3>

<p>

<li><h4 data-i18n='DcdPay'>You <code>decide—pay, only if it wows you!</code>. 24 hours after presentation.</h4>
</li>
</ul>" 




onclick="myFunctionB(this);">
    <h4 data-i18n="Funrl">FUNERAL</h4>
  </div>
  <div class="column">
    <img src="https://drive.google.com/thumbnail?id=1PMFQofbL34Iu-iGA-5iNFxtc3bkeAkIp" alt="


<h2 data-i18n='CurntVw'>You are currently viewing: Other Invitations Deliverables:</h2>
<ul style='list-style-type:circle'>
<li><h4 data-i18n='Chsinvi'>Choose invitation design from available templates.</h4></li>
<p>
<li><h4 data-i18n='PicUpld'>Upload the wedding picture.</h4></li>
<li>
<h4 data-i18n='Invipslz'>You can choose from personalized (<code>{{option}}</code>, invitees' names on invitations, 2-100 or more invitations) 
or plain no-name invitation for all (1 invitation).</h4>
</li>
<p>
<li><h4 data-i18n='Svthdate'>Free <code>'Save the Date'</code> website announcement link (by our partner, 
www. announceitonline.com) to share with your future guests.
</h4></li>
<p>
<li><h4 data-i18n='Weblnk'>A <code>dedicated website</code> link for your event, 
with your wedding storytelling (authored by you), location maps, 
and location pictures (through geolocalisation, if possible).
</h4></li>
<p>
  <li><h4 data-i18n='Invtupdt'><code>Keep invitees updated</code> (if they are registered) about eventual changes until 1 week before the event date.</h4>
</li>
<p> 
<li><h4 data-i18n='Rvpmail'>RSVP form: <code>Guests attendance confirmation</code> (if they want). 
Directly to your email.</h4>
</li>
<p>
<li><h4 data-i18n='AnlyDbrd'><code>Event analysis dashboard</code> few days before, and after event (depends on guests feedback)
</h4>
</li>

<h3 data-i18n='LstbFmst'>::::Last but Foremost::::</h3>

<p>

<li><h4 data-i18n='DcdPay'>You <code>decide—pay, only if it wows you!</code>. 24 hours after presentation.</h4>
</li>
</ul>" 


onclick="myFunctionB(this);">
    <h4 data-i18n="Othrs">OTHERS</h4>
  </div>
   </div>

<div class="container">
  <span onclick="this.parentElement.style.display='none'" class="closebtn">&times;</span>
   <img id="expandedImg2" style="width:30%">
   <div id="imgtext2"></div>
</div>
<div style="text-align:left">
<br>
<br>

<a href="/login.html"
button class="button button2" target="_blank" data-i18n="LgIn">Login or SignUp to Start</a> 
</div>

</div>

<script>
/*
//////////////////////////////FUNCTIONS EXPLAINED///////////////////////////////////////////////////

1: Google Drive ID Extraction:
::::::::::::::::::::::::::::::::
- The match(/id=([^&]+)/)?.[1] extracts the id parameter from the Google Drive URL.
- This ID is used for mapping.

2: Fallback Handling:
::::::::::::::::::::::::::::::::
- If no mapping exists, the original ID or file name is reused.

3: Image Source Adjustment:
::::::::::::::::::::::::::::::::
- For Google Drive images, reconstruct the URL with the mapped id.

What to Check:
Ensure that the imageMappingA and imageMappingB include the correct Google Drive IDs or filenames.
Verify that your image URLs are consistent between the <img> elements and mappings.

//////////////////////////////////////////////////////////////////////////////////////////////////
*/

  function myFunctionB(imgs2) {
    // Correct mapping for images in the second section
    const imageMappingB = {
      "10_fsZIMNeGylCHYc0jZZtOUAIClm1jjH": "10_fsZIMNeGylCHYc0jZZtOUAIClm1jjH",
      "1n-k1cs8gNwMegPm2ZE_EAyWBad3zlbnS": "1n-k1cs8gNwMegPm2ZE_EAyWBad3zlbnS",
      "1Qx9UMsr8ZyRA3XlDcvcOWSEQ21xxZ4h9": "1Qx9UMsr8ZyRA3XlDcvcOWSEQ21xxZ4h9",
      "18uxTgIMblsUGkO0lbSVXgE44cXVDEY0S": "18uxTgIMblsUGkO0lbSVXgE44cXVDEY0S",
      "1H1QF35RN11GPPirFzoDkHk-nhwG9h95C": "1H1QF35RN11GPPirFzoDkHk-nhwG9h95C",
      "18qUMjopI2k5mj-ESR5ukHl2O1HlRGVb2": "18qUMjopI2k5mj-ESR5ukHl2O1HlRGVb2",
      "1GgI3XifFRVfoqTTyHHcuV7tVwob3AFx5": "1GgI3XifFRVfoqTTyHHcuV7tVwob3AFx5", 
      "1TrWCfOF5nLR38hXOeTT1cLpD94YyTRxF": "1TrWCfOF5nLR38hXOeTT1cLpD94YyTRxF",
      "1Lx6C6hARe5aVpNCotciy3bZF4sJYqbQJ": "1Lx6C6hARe5aVpNCotciy3bZF4sJYqbQJ",
      "1PMFQofbL34Iu-iGA-5iNFxtc3bkeAkIp": "1PMFQofbL34Iu-iGA-5iNFxtc3bkeAkIp"
      
    };
  
    var expandImg2 = document.getElementById("expandedImg2");
    var imgText2 = document.getElementById("imgtext2");
  
    // Extract Google Drive ID or filename
    const srcUrl2 = imgs2.src;
    const driveIdOrFilename = srcUrl2.match(/id=([^&]+)/)?.[1] || srcUrl2.split("/").pop();
  
    // Use the mapping to determine the new image
    const newImageIdOrFilename = imageMappingB[driveIdOrFilename] || driveIdOrFilename; // Fallback
    expandImg2.src = newImageIdOrFilename.startsWith("http") 
      ? newImageIdOrFilename 
      : `https://drive.google.com/thumbnail?id=${newImageIdOrFilename}`;
    imgText2.innerHTML = imgs2.alt;
    expandImg2.parentElement.style.display = "block";
  }
  

  <!-- Link to JavaScript -->
  
</script>

<script type="module" src="privateInvitation.js"></script>

</body>
</html>






























