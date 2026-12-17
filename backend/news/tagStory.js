// Threat tags for the Cyber section. Each story gets the tags whose keywords
// appear in its headline or summary (up to 3). The tag ids are also the names
// of the Study pages (#study-ransomware, ...).

const MAX_TAGS = 3;
const TITLE_WEIGHT = 2; // a keyword in the headline counts double

const TAGS = [
  { id: "ransomware",
    pattern: /\b(ransomware|ransom|extortion|leak site|lockbit|akira|qilin|clop|blackcat|alphv|black ?basta|medusa|play ransomware)\b/gi },
  { id: "phishing",
    pattern: /\b(phishing|phish\w*|smishing|vishing|spear-?phishing|fake (?:login|website|link|email|sms|message|page)s?|credential (?:harvest\w*|theft|stealing)|impersonat\w+|spoof(?:ed|ing) (?:email|website|domain|sms|call|number)s?)\b/gi },
  { id: "data-breach",
    pattern: /\b(data (?:breach|leak)\w*|breach\w*|leak(?:ed|s)?|exposed (?:data|records|database)|stolen data|personal data|(?:customer|partner|user|patient|student|citizen|account)s?\W? (?:data|information|details)|records? (?:stolen|exposed|leaked)|stealing (?:citizens|customers|users)\W? data|database (?:hacked|exposed))\b/gi },
  { id: "vulnerability",
    pattern: /\b(vulnerabilit\w+|cve-\d{4}-\d+|zero-?days?|0-?day|flaws?|exploit\w*|security update|patch(?:ed|es)?|rce|remote code execution|privilege escalation|bugs?)\b/gi },
  { id: "malware",
    pattern: /\b(malware|trojans?|spyware|botnets?|infostealers?|stealers?|backdoors?|worms?|rootkits?|remote access trojan|loaders?|malicious (?:app|apk|extension|package)s?)\b/gi },
  { id: "scam",
    pattern: /\b(scams?|scammers?|fraud\w*|swindl\w+|fake (?:call|job|investment|scheme|challan|offer)s?|call cent(?:er|re)s?|otp|sim swap\w*|ponzi|cheat\w*|con artists?|financial crime)\b/gi },
];

function countMatches(text, pattern) {
  return (text.match(pattern) || []).length;
}

// How strongly a story is about one tag: the number of keyword matches.
function scoreTag(tag, title, summary) {
  return countMatches(title, tag.pattern) * TITLE_WEIGHT + countMatches(summary, tag.pattern);
}

// Returns the ids of the best tags for a story, best first, e.g. ["phishing", "scam"].
function tagStory(title = "", summary = "") {
  const scored = TAGS.map((tag) => ({ id: tag.id, score: scoreTag(tag, title, summary) }));
  const matching = scored.filter((tag) => tag.score > 0);
  matching.sort((a, b) => b.score - a.score);
  return matching.slice(0, MAX_TAGS).map((tag) => tag.id);
}

module.exports = { tagStory };
