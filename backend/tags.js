// Threat tags for the Cyber section. Each story gets the tags whose keywords
// appear in its headline or summary (headline matches count double), at most 3.
// The ids are also the names of the Study pages (#study-ransomware, ...).

const TAGS = [
  { id: "ransomware", name: "Ransomware",
    re: /\b(ransomware|ransom|extortion|leak site|lockbit|akira|qilin|clop|blackcat|alphv|black ?basta|medusa|play ransomware)\b/gi },
  { id: "phishing", name: "Phishing",
    re: /\b(phishing|phish\w*|smishing|vishing|spear-?phishing|fake (?:login|website|link|email|sms|message|page)s?|credential (?:harvest\w*|theft|stealing)|impersonat\w+|spoof(?:ed|ing) (?:email|website|domain|sms|call|number)s?)\b/gi },
  { id: "data-breach", name: "Data breach",
    re: /\b(data (?:breach|leak)\w*|breach\w*|leak(?:ed|s)?|exposed (?:data|records|database)|stolen data|personal data|(?:customer|partner|user|patient|student|citizen|account)s?\W? (?:data|information|details)|records? (?:stolen|exposed|leaked)|stealing (?:citizens|customers|users)\W? data|database (?:hacked|exposed))\b/gi },
  { id: "vulnerability", name: "Vulnerability",
    re: /\b(vulnerabilit\w+|cve-\d{4}-\d+|zero-?days?|0-?day|flaws?|exploit\w*|security update|patch(?:ed|es)?|rce|remote code execution|privilege escalation|bugs?)\b/gi },
  { id: "malware", name: "Malware",
    re: /\b(malware|trojans?|spyware|botnets?|infostealers?|stealers?|backdoors?|worms?|rootkits?|remote access trojan|loaders?|malicious (?:app|apk|extension|package)s?)\b/gi },
  { id: "scam", name: "Scam/Fraud",
    re: /\b(scams?|scammers?|fraud\w*|swindl\w+|fake (?:call|job|investment|scheme|challan|offer)s?|call cent(?:er|re)s?|otp|sim swap\w*|ponzi|cheat\w*|con artists?|financial crime)\b/gi },
];

function tagStory(title = "", summary = "") {
  const scored = TAGS.map((t) => {
    const inTitle = (title.match(t.re) || []).length;
    const inSummary = (summary.match(t.re) || []).length;
    return { id: t.id, score: inTitle * 2 + inSummary };
  }).filter((t) => t.score > 0);
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 3).map((t) => t.id);
}

module.exports = { TAGS, tagStory };
