// Reads a cyber RSS feed with the same code as the news (readFeed.js),
// removes adverts, and tags each story with its threat type (Ransomware,
// Phishing, ...) for the Study pages.
// Each cyber story looks like: { id, title, link, summary, image, source, region, tags, publishedAt }

const { readFeed } = require("./readFeed");
const { tagStory } = require("./tagStory");

// Words that mark a promotional post (webinars, sponsored content, deals), which is not news.
const PROMO_WORDS = /\b(webinar|sponsored|partner content|giveaway|deal of the day|% off)\b/i;

function isPromo(story) {
  if (PROMO_WORDS.test(story.title)) return true;
  return /^sponsored/i.test(story.creator); // some sites name the author "Sponsored by ..."
}

// BleepingComputer also covers general tech. For it we keep only stories in
// its "Security" category, or stories that got a threat tag.
function isSecurityStory(story, tags) {
  if (tags.length > 0) return true;
  return story.categories.some((category) => /security/i.test(category));
}

// Returns { items, total }: the cyber stories to show, and how many items the feed had.
async function readCyberFeed(source, previousStories) {
  const { stories, total } = await readFeed(source, previousStories);
  const items = [];
  for (const story of stories) {
    if (isPromo(story)) continue;
    const tags = tagStory(story.title, story.summary);
    if (source.securityOnly && !isSecurityStory(story, tags)) continue;
    items.push({
      id: story.id,
      title: story.title,
      link: story.link,
      summary: story.summary,
      image: story.image,
      source: source.id,
      region: source.region,
      tags,
      publishedAt: story.publishedAt,
    });
  }
  return { items, total };
}

module.exports = { readCyberFeed };
