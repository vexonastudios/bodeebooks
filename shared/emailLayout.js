'use strict';

// Shared by the BodeeBooks website and the separately deployed BodeeGuard API.
// Keep the two emailLayout.js files identical. All copy is text, never raw HTML.
const media = 'https://www.bodeebooks.com/mail/';
const font = 'Arial,Helvetica,sans-serif';
const table = 'role="presentation" border="0" cellspacing="0" cellpadding="0"';
const link = 'color:#216750;text-decoration:underline;';
const escape = value => String(value).replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]);

/**
 * @param {{guard?:boolean,preview:string,label:string,title:string,copy:string,
 *   deadline?:string,code?:string,action?:{url:string,label:string},
 *   note?:string,reason:string,unsubscribe?:{url:string,address:string}}} data
 */
function emailLayout(data) {
  const {guard,preview,label,title,copy,deadline,code,action,note,reason,unsubscribe} = data;
  const icon = guard ? 'https://www.bodeebooks.com/guard-icons/bodeeguard-parent-192.png' : media+'books.png';
  const wordmark = guard ? 'Bodee<span style="color:#99e8bf">Guard</span>' : 'Bodee<span style="color:#99e8bf">Books</span>';
  const preheader = escape(preview) + '&zwnj;&nbsp;'.repeat(80);
  const end = deadline ? escape(deadline).replace(/ at (.+)$/, ' <span style="white-space:nowrap">at $1</span>') : '';
  const panel = 'background:#edf6ef;border:1px solid #d2e6d8;border-radius:12px;color:#153a36;';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<title>${escape(title)}</title>
<style>
@media only screen and (max-width:540px) {
  .page {padding:12px 6px!important}
  .pad {padding-left:20px!important;padding-right:20px!important}
  .brand {padding-left:18px!important;height:84px!important}
  .mark {font-size:21px!important}
  .hills {width:142px!important}
  .land {width:142px!important;height:auto!important}
  .headline {font-size:29px!important;line-height:35px!important}
  .button {width:100%!important}
}
@media only screen and (max-width:350px) {
  .hills,.calendar {display:none!important}
  .pad {padding-left:16px!important;padding-right:16px!important}
}
</style></head>
<body style="margin:0;padding:0;background:#f4f5ef;-webkit-text-size-adjust:100%;font-family:${font}">
<div aria-hidden="true" style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${preheader}</div>
<table ${table} width="100%" bgcolor="#f4f5ef"><tr><td class="page" align="center" style="padding:32px 12px">
<!--[if mso]><table ${table} width="600"><tr><td><![endif]-->
<table ${table} width="100%" style="max-width:600px;border-collapse:separate;border-spacing:0">
<tr><td bgcolor="#113e36" style="border-radius:18px 18px 0 0;background:#113e36">
  <table ${table} width="100%"><tr>
    <td class="brand" height="104" valign="middle" style="padding-left:36px">
      <table ${table}><tr>
        <td width="42" align="center">
          <img src="${icon}" width="${guard?38:29}" height="${guard?38:29}" alt="" style="display:block;border:0;box-sizing:content-box;padding:${guard?2:6}px;background:#ffffff;border-radius:10px">
        </td>
        <td class="mark" style="padding-left:10px;font:bold 26px/32px ${guard?font:'Georgia,serif'};color:#ffffff;letter-spacing:-0.7px;white-space:nowrap">${wordmark}</td>
      </tr></table>
    </td>
    <td class="hills" width="245" valign="bottom" align="right" style="font-size:0;line-height:0">
      <img class="land" src="${media}hills.png" width="245" height="98" alt="" style="display:block;width:100%;max-width:245px;height:auto;border:0;border-radius:0 17px 0 0">
    </td>
  </tr></table>
</td></tr>
<tr><td class="pad" bgcolor="#ffffff" style="background:#ffffff;border:1px solid #dfe6dd;border-top:0;border-radius:0 0 18px 18px;padding:32px 38px 30px;font-family:${font};text-align:left">
  <p style="margin:0 0 10px;color:#267353;font:bold 12px/18px ${font};letter-spacing:1.6px;text-transform:uppercase">${escape(label)}</p>
  <h1 class="headline" style="margin:0 0 20px;color:#153a36;font:bold 32px/39px Georgia,serif;letter-spacing:-0.75px;text-wrap:balance">${escape(title)}</h1>
  ${deadline ? `<table ${table} width="100%"><tr><td style="padding:0 0 20px">
    <table ${table} width="100%" style="${panel}"><tr>
      <td class="calendar" width="30" valign="middle" style="padding:16px 0 16px 18px"><img src="${media}calendar.png" width="30" height="30" alt="" style="display:block;border:0"></td>
      <td style="padding:14px 16px;font:16px/24px ${font};color:#153a36">
        <span style="font-size:13px;color:#406754">Trial end date</span><br>
        <strong>${end}</strong>
      </td>
    </tr></table>
  </td></tr></table>` : ''}
  <p style="margin:0;color:#334d46;font:16px/26px ${font}">${escape(copy)}</p>
  ${code ? `<table ${table} width="100%"><tr><td style="padding-top:20px">
    <div style="${panel}padding:18px 8px;text-align:center">
      <strong style="font:bold 32px/40px 'Courier New',monospace;letter-spacing:5px">${escape(code)}</strong><br>
      <span style="color:#406754;font:14px/22px ${font}">Expires in 10 minutes</span>
    </div>
  </td></tr></table>` : ''}
  ${action ? `<table ${table} class="button"><tr><td style="padding-top:22px">
    <table ${table} width="100%"><tr><td align="center" bgcolor="#216750" style="border-radius:9px;mso-padding-alt:15px 24px">
      <a href="${escape(action.url)}" style="display:block;padding:15px 24px;font:bold 16px/21px ${font};color:#ffffff;text-decoration:none">${escape(action.label)}&nbsp; &#8594;</a>
    </td></tr></table>
  </td></tr></table>` : ''}
  ${note ? `<p style="margin:23px 0 0;padding-top:19px;border-top:1px solid #e3eae3;font:15px/24px ${font};color:#465f57">${escape(note)}</p>` : ''}
</td></tr>
<tr><td class="pad" align="center" style="padding:22px 30px 12px;color:#52685f;font:13px/21px ${font}">
  <strong style="color:#234c3f">BodeeBooks</strong> &nbsp;·&nbsp; <a href="mailto:contact@bodeebooks.com" style="${link}">Contact support</a><br>
  ${escape(reason)}
  ${unsubscribe ? `<br>Vexona Studios · ${escape(unsubscribe.address)}<br><a style="${link}" href="${escape(unsubscribe.url)}">Unsubscribe from updates</a>` : ''}
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
}

module.exports = { emailLayout };
