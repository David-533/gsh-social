const httpsUrl = value => {
  try {
    const url = new URL(value?.trim());
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
};

const firstImage = item => {
  for (const tag of ["media:content", "media:thumbnail", "enclosure"]) {
    for (const node of item.getElementsByTagName(tag)) {
      const type = node.getAttribute("type") || node.getAttribute("medium") || "image";
      if (!type.startsWith("image")) continue;
      const url = httpsUrl(node.getAttribute("url"));
      if (url) return url;
    }
  }
  const html = item.getElementsByTagName("content:encoded")[0]?.textContent
    || item.getElementsByTagName("description")[0]?.textContent
    || "";
  return httpsUrl(html.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1]);
};

const readTimestamp = item => {
  const raw = item.getElementsByTagName("pubDate")[0]?.textContent
    || item.getElementsByTagName("dc:date")[0]?.textContent;
  const time = Date.parse(raw?.trim());
  return Number.isNaN(time) ? 0 : time;
};

export const parseNewsFeed = xmlText => {
  const xml = new DOMParser().parseFromString(xmlText, "application/xml");
  if (xml.querySelector("parsererror")) throw new Error("Invalid news feed");
  const seen = new Set();
  return [...xml.querySelectorAll("item")].flatMap(item => {
    const title = item.getElementsByTagName("title")[0]?.textContent?.trim();
    const timestamp = readTimestamp(item);
    const url = httpsUrl(item.getElementsByTagName("link")[0]?.textContent);
    if (!title || !url || !timestamp || seen.has(url)) return [];
    seen.add(url);
    return [{
      title,
      url,
      image: firstImage(item),
      timestamp,
    }];
  });
};
