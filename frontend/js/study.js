// The Study pages (#study-ransomware, #study-phishing, ...): their text, and
// the code that draws a Study page when its address is opened.
// Plain language on purpose: written for someone who has never studied security.
// The ids match the tags the server puts on cyber stories (backend/news/tagStory.js).

import { $, esc, ago } from "./helpers.js";
import { state, getOutlet } from "./state.js";

export const STUDY = {
  ransomware: {
    name: "Ransomware",
    line: "Criminals lock an organisation's files, steal a copy, and demand money for the key and their silence.",
    what: "Ransomware is malicious software that scrambles (encrypts) the files on an organisation's computers so nobody can open them, then shows a note demanding payment for the key. Most gangs now also copy the data before locking it and threaten to publish it on their \"leak site\" if the victim doesn't pay.",
    how: [
      ["Get in", "Usually through a stolen password, a phishing email, or an unpatched VPN, firewall or email server facing the internet."],
      ["Spread quietly", "They move from computer to computer for days or weeks, take over an administrator account and delete or encrypt the backups."],
      ["Steal data", "They copy files such as customer records, contracts and staff data to their own servers."],
      ["Lock everything", "They encrypt as many machines as possible at once, often at night or on a holiday, and leave a ransom note."],
      ["Pressure", "They post the victim's name on their leak site with a countdown and threaten to publish the stolen data."],
    ],
    signs: [
      "Files suddenly renamed with strange extensions and won't open",
      "Text files called README, HOW_TO_DECRYPT or similar appearing in many folders",
      "Antivirus or backup software turned off without anyone in IT doing it",
      "Administrator logins at odd hours or from unusual places",
      "Very large uploads leaving the network",
    ],
    protect: [
      "Keep backups that attackers can't reach (offline or locked against changes) and test that you can actually restore them",
      "Install security updates quickly, especially on VPNs, firewalls and email servers that face the internet",
      "Turn on two-step verification for email, VPN and remote access",
      "Give administrator rights only to people who need them, and use separate admin accounts",
      "If it happens: disconnect affected machines from the network, don't switch them off (evidence), don't contact the attackers, and report it",
    ],
  },

  phishing: {
    name: "Phishing",
    line: "Fake messages that pretend to be someone you trust so you'll click, log in or share a code.",
    what: "Phishing is a message that pretends to come from someone you trust, such as your bank, a courier, a government department or your boss, to trick you into clicking a link, typing your password or one-time code (OTP) into a fake page, or opening a harmful file. When it arrives by SMS it's often called smishing; by phone call, vishing.",
    how: [
      ["Copy a brand", "The attacker copies the logo, wording and style of a real organisation."],
      ["Create urgency", "\"Your account will be blocked\", \"Unpaid e-challan\", \"Parcel on hold\": panic makes people act before thinking."],
      ["Send you to a fake page", "The link leads to a page that looks real but sits on the attacker's own web address."],
      ["Capture what you type", "Your password, card number or OTP goes straight to the attacker."],
      ["Use it immediately", "They log in, move money or take over your WhatsApp or email within minutes."],
    ],
    signs: [
      "Pressure to act right now, or a threat if you don't",
      "A sender address or number that's slightly different from the real one",
      "A link whose web address doesn't match the real site (press and hold, or hover, to check)",
      "Any request for your OTP, PIN, password or CNIC details",
      "Attachments you didn't expect, especially .zip, .html or .apk files",
    ],
    protect: [
      "Don't use the link: open the official app or type the website address yourself",
      "Never share an OTP or PIN. Real banks and government offices never ask for them",
      "Turn on two-step verification for WhatsApp, email and social media",
      "Use a password manager: it won't fill in your password on a fake site",
      "Report the message as spam and delete it",
    ],
  },

  "data-breach": {
    name: "Data breach",
    line: "Personal or company information gets out to people who were never supposed to have it.",
    what: "A data breach happens when information such as names, phone numbers, CNIC numbers, passwords or bank details is accessed or leaked without permission. It can come from hackers, from a database left open on the internet by mistake, or from an insider. Once leaked, the data is often sold and used for scams that sound convincing because they know your details.",
    how: [
      ["Find a weak spot", "An exposed database, a staff member's stolen login, or a website with a known bug."],
      ["Copy the data", "Attackers download as much as they can, often without being noticed."],
      ["Sell or leak it", "The data is sold on criminal forums or posted publicly."],
      ["Reuse it", "Criminals use it for targeted scam calls, phishing and logging into other accounts with reused passwords."],
    ],
    signs: [
      "A company tells you your data was involved in an incident",
      "Scam callers who already know your name, CNIC or account details",
      "Password reset emails you didn't ask for",
      "Login alerts from places or devices you don't recognise",
    ],
    protect: [
      "Use a different password for every important account, so one leak doesn't open the rest",
      "After a breach, change that service's password and anywhere you reused it",
      "Turn on two-step verification wherever you can",
      "Be extra careful with calls or messages that use your personal details to seem genuine",
      "Share copies of your CNIC only when truly needed, and write the purpose on the copy",
    ],
  },

  vulnerability: {
    name: "Vulnerability",
    line: "A weakness in software or hardware that attackers can use to break in.",
    what: "A vulnerability is a flaw in software or hardware that lets an attacker do something they shouldn't, like run their own code or read private data. Known vulnerabilities get an ID such as CVE-2026-12345. A \"zero-day\" is one attackers use before a fix exists.",
    how: [
      ["A bug is found", "By a researcher, the vendor, or sometimes by attackers first."],
      ["A fix is released", "The vendor publishes a security update and an advisory."],
      ["Attackers study the fix", "Comparing old and new versions shows exactly where the bug is."],
      ["Mass scanning", "Attackers scan the internet for systems that haven't installed the fix yet, often within days."],
      ["Break in", "Unpatched systems are taken over and used for data theft or ransomware."],
    ],
    signs: [
      "Security update notices from your phone, laptop, browser or router",
      "PKCERT advisories that mention software you use",
      "Vendor emails about \"critical\" or \"actively exploited\" issues",
      "Unknown programs or accounts appearing soon after a bug is announced",
    ],
    protect: [
      "Turn on automatic updates for your phone, Windows, browser and apps",
      "Update your Wi-Fi router too, or replace it if it no longer gets updates",
      "Remove apps and software you no longer use",
      "Organisations: know which systems face the internet and patch bugs that attackers are already using first",
      "Follow PKCERT advisories and act on the ones that match your systems",
    ],
  },

  malware: {
    name: "Malware",
    line: "Harmful software that spies on you, steals your data or lets criminals control your device.",
    what: "Malware is any software made to cause harm. It includes viruses, trojans (harmful apps disguised as useful ones), spyware, infostealers that grab saved passwords and logged-in sessions, banking trojans and botnets that turn devices into a criminal network.",
    how: [
      ["Disguise", "It hides inside cracked software, fake APKs outside the Play Store, email attachments, browser extensions or fake update pop-ups."],
      ["Get permission", "It asks for powerful permissions, such as Accessibility or SMS access on Android, or admin rights on Windows."],
      ["Run quietly", "It works in the background so you don't notice."],
      ["Steal or control", "It sends your passwords, messages and files to the attacker, or lets them control the device."],
    ],
    signs: [
      "Battery draining fast or the device getting hot while idle",
      "Pop-ups, new apps or browser extensions you didn't install",
      "Apps asking for Accessibility or SMS permission without a clear reason",
      "Your accounts logged in from devices you don't recognise",
      "Antivirus or Google Play Protect switched off",
    ],
    protect: [
      "Install apps only from the official Play Store or App Store",
      "Avoid cracked software, games and \"mod\" APKs: they are a common way malware spreads",
      "Check app permissions and remove ones that don't make sense",
      "Keep Google Play Protect or Windows Security turned on",
      "If infected: disconnect it, change your passwords from a clean device, then factory reset or reinstall",
    ],
  },

  scam: {
    name: "Scam/Fraud",
    line: "Tricks that get people to hand over money, codes or access, by phone, WhatsApp, SMS or social media.",
    what: "Online scams and fraud use lies to make you send money or give access. Common ones in Pakistan include fake bank or \"helpline\" calls asking for OTPs, fake prize and lottery messages, fake jobs that ask for a fee, investment schemes promising big returns, fake e-challans and SIM-swap fraud.",
    how: [
      ["Make contact", "A call, WhatsApp message, SMS or social media post, often from a number that looks official."],
      ["Build trust or panic", "They claim to be your bank, a government office or a relative in trouble, or offer something too good to miss."],
      ["Ask for something", "Your OTP, a \"processing fee\", a transfer, or for you to install a remote-access app like AnyDesk."],
      ["Move the money fast", "The money passes through other people's accounts quickly so it's hard to trace or recover."],
    ],
    signs: [
      "It sounds too good to be true: prizes, high returns, easy jobs",
      "Pressure to act immediately or keep it secret",
      "Anyone asking for your OTP, PIN or password",
      "Payment requested to a personal account, as gift cards or as crypto",
      "Being asked to install an app so they can \"help\" you",
    ],
    protect: [
      "Hang up and call the official number yourself (from the back of your card or the official website)",
      "Never share an OTP or PIN with anyone, even someone claiming to be from your bank",
      "Check companies, jobs and investment schemes independently before paying anything",
      "Tell older family members about these tricks: they are targeted often",
      "If you've lost money, call your bank straight away to block the transfer, then report it",
    ],
  },
};

// Where to report in Pakistan (shown on every Study page)
const REPORT = [
  ["Individuals", "Call the NCCIA helpline 1799, use the NCCIA Cyber Info app, or call police on 15 (now connected to NCCIA)."],
  ["Money lost", "Call your bank's official helpline first so they can try to stop the transfer, then report to NCCIA."],
  ["Organisations", "Report incidents to PKCERT, Pakistan's National CERT, at pkcert.gov.pk/report-incident or cert@pkcert.gov.pk."],
];

// Threat tag ids in the order they are shown, and their names.
export const TAGS = ["ransomware", "phishing", "data-breach", "vulnerability", "malware", "scam"];
export const TAG_NAME = Object.fromEntries(TAGS.map((t) => [t, STUDY[t].name]));

// ---- drawing a Study page ----
function renderStudy(t) {
  const d = STUDY[t];
  const latest = (region) => {
    const L = state.cyberStories.filter((s) => s.region === region && s.tags.includes(t)).slice(0, 6);
    return L.length
      ? `<ul class="st-list">${L.map((s) => `<li><button data-open="${esc(s.id)}"><span class="t">${esc(s.title)}</span><span class="m">${esc(getOutlet(s).name)} · ${ago(s.publishedAt)}</span></button></li>`).join("")}</ul>`
      : `<p class="st-empty">No ${region === "Pakistan" ? "Pakistani" : "world"} stories tagged ${esc(d.name)} right now.</p>`;
  };
  $("study").innerHTML = `
      <div class="wrap st-wrap">
        <a class="st-back" href="#news" data-t="Cyber">← Back to Cyber</a>
        <p class="eyebrow st-eye">Study</p>
        <h1 class="display st-h">${esc(d.name)}</h1>
        <p class="st-line">${esc(d.line)}</p>
        <nav class="st-toc scroll" aria-label="On this page"><a href="#st-what">What it is</a><a href="#st-how">How it works</a><a href="#st-signs">Warning signs</a><a href="#st-protect">Protect yourself</a><a href="#st-latest">Latest stories</a></nav>

        <section id="st-what" class="st-sec"><h2 class="display">What it is</h2><p class="st-p">${esc(d.what)}</p></section>
        <section id="st-how" class="st-sec"><h2 class="display">How it works</h2>
          <ol class="st-steps">${d.how.map(([h, p], i) => `<li><span class="n">${String(i + 1).padStart(2, "0")}</span><div><h3>${esc(h)}</h3><p>${esc(p)}</p></div></li>`).join("")}</ol></section>
        <section id="st-signs" class="st-sec"><h2 class="display">Warning signs</h2>
          <ul class="st-bul is-warn">${d.signs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>
        <section id="st-protect" class="st-sec"><h2 class="display">Protect yourself</h2>
          <ul class="st-bul is-ok">${d.protect.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          <div class="st-report"><h3 class="display">Report it in Pakistan</h3>${REPORT.map(([k, v]) => `<p><b>${esc(k)}:</b> ${esc(v)}</p>`).join("")}</div></section>
        <section id="st-latest" class="st-sec"><h2 class="display">Latest ${esc(d.name.toLowerCase())} stories</h2>
          <div class="st-cols"><div><h3 class="st-col-h">Pakistan</h3>${latest("Pakistan")}</div><div><h3 class="st-col-h">World</h3>${latest("World")}</div></div></section>

        <div class="st-more"><span>Other threats</span>${TAGS.filter((x) => x !== t).map((x) => `<a class="tag" href="#study-${x}">${esc(TAG_NAME[x])}</a>`).join("")}</div>
      </div>`;
}

// Hash routing: #study-<tag> shows a Study page, anything else shows the site.
export function route() {
  const m = location.hash.match(/^#study-([a-z-]+)$/);
  const t = m && STUDY[m[1]] ? m[1] : null;
  document.body.classList.toggle("studying", Boolean(t));
  $("study").hidden = !t;
  if (t) { renderStudy(t); scrollTo({ top: 0 }); document.title = `${TAG_NAME[t]} · Study · Akhbaar`; }
  else document.title = "Akhbaar — Pakistan and world news, one page";
}
