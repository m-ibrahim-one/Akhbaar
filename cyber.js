// The Cyber section: reads a cyber RSS feed with the same code as the news
// (readFeed in feeds.js), removes adverts, and tags each story with its
// threat type (Ransomware, Phishing, ...) for the Study pages.
// Each cyber item looks like: { id, title, link, summary, image, source, region, tags, publishedAt }

const { readFeed } = require("./feeds");
const { tagStory } = require("./tags");

// Promotional posts (webinars, sponsored content, deals) are not news.
const PROMO = /\b(webinar|sponsored|partner content|giveaway|deal of the day|% off)\b/i;

function isPromo(story) {
  return PROMO.test(story.title) || /^sponsored/i.test(story.creator);
}

// BleepingComputer also covers general tech, so for it we keep only stories in
// its "Security" category, or stories that got a threat tag.
function isSecurityStory(story, tags) {
  if (tags.length) return true;
  return story.categories.some((category) => /security/i.test(category));
}

async function readCyberFeed(source, existing) {
  const { stories, total } = await readFeed(source, existing);
  const items = [];
  for (const story of stories) {
    if (isPromo(story)) continue;
    const tags = tagStory(story.title, story.summary);
    if (source.securityOnly && !isSecurityStory(story, tags)) continue;
    items.push({
      id: story.id, title: story.title, link: story.link, summary: story.summary, image: story.image,
      source: source.id, region: source.region, tags, publishedAt: story.publishedAt,
    });
  }
  return { items, total };
}

module.exports = { readCyberFeed };
