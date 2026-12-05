import test from "node:test";
import assert from "node:assert/strict";
import {
  clearCommonsCache,
  extractKeywords,
  findCommonsImage,
  isAllowedLicense,
} from "../src/Server/commonsImages.js";

const meta = values => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value }]));

function commonsPage(title, metadata, mime = "image/jpeg") {
  const file = encodeURIComponent(title.replace(/^File:/, "").replace(/ /g, "_"));
  return {
    title,
    imageinfo: [{
      mime,
      url: `https://upload.wikimedia.org/wikipedia/commons/a/ab/${file}`,
      thumburl: `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${file}/960px-${file}`,
      thumbwidth: 960,
      thumbheight: 640,
      width: 3000,
      height: 2000,
      descriptionurl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
      extmetadata: meta(metadata),
    }],
  };
}

const freeLicense = {
  LicenseShortName: "CC BY-SA 4.0",
  License: "cc-by-sa-4.0",
  LicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
  Artist: "<a href=\"//commons.wikimedia.org/wiki/User:Exemple\">Jean Exemple</a>",
};

async function withCommons(pages, run) {
  const originalFetch = globalThis.fetch;
  const urls = [];
  globalThis.fetch = async url => {
    urls.push(String(url));
    return new Response(JSON.stringify({ query: { pages } }));
  };
  try {
    clearCommonsCache();
    await run(urls);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("keywords keep proper nouns as strong terms and drop filler words", () => {
  const { strong, all } = extractKeywords("Tennis : Alcaraz bat Sinner en finale à Roland-Garros");
  assert.deepEqual(strong, ["alcaraz", "sinner", "roland", "garros"]);
  assert.ok(all.includes("finale"));
  assert.ok(!strong.includes("tennis"), "le premier mot du titre n’est pas un nom propre certain");
  assert.deepEqual(extractKeywords("Les prix augmentent encore cette semaine").strong, []);
});

test("only free licences with attribution are accepted", () => {
  assert.equal(isAllowedLicense(meta(freeLicense)), true);
  assert.equal(isAllowedLicense(meta({ LicenseShortName: "Public domain", License: "pd" })), true);
  assert.equal(isAllowedLicense(meta({ LicenseShortName: "CC0", License: "cc0" })), true);
  assert.equal(isAllowedLicense(meta({ ...freeLicense, LicenseShortName: "CC BY-NC 4.0", License: "cc-by-nc-4.0" })), false);
  assert.equal(isAllowedLicense(meta({ ...freeLicense, LicenseShortName: "CC BY-ND 2.0", License: "cc-by-nd-2.0" })), false);
  assert.equal(isAllowedLicense(meta({ ...freeLicense, Artist: "" })), false);
  assert.equal(isAllowedLicense(meta({ ...freeLicense, Restrictions: "trademarked" })), false);
  assert.equal(isAllowedLicense(meta({ LicenseShortName: "Fair use" })), false);
});

test("returns a relevant free image with its credit", async () => {
  const pages = [
    commonsPage("File:Carlos Alcaraz vs Jannik Sinner Roland-Garros 2024 finale.jpg", {
      ...freeLicense,
      ImageDescription: "Carlos Alcaraz et Jannik Sinner lors de la finale",
    }),
  ];
  await withCommons(pages, async urls => {
    const image = await findCommonsImage("Tennis : Alcaraz bat Sinner en finale à Roland-Garros");
    assert.ok(image);
    assert.match(image.src, /^https:\/\/upload\.wikimedia\.org\//);
    assert.match(image.pageUrl, /^https:\/\/commons\.wikimedia\.org\/wiki\//);
    assert.equal(image.author, "Jean Exemple");
    assert.equal(image.license, "CC BY-SA 4.0");
    assert.equal(image.width, 3000);
    assert.match(image.srcset, /\/500px-.* 500w, .*\/960px-.* 960w, .*\/1280px-.* 1280w$/);
    assert.equal(urls.length, 1);
    assert.match(urls[0], /gsrsearch=alcaraz\+sinner\+roland/);
    await findCommonsImage("Tennis : Alcaraz bat Sinner en finale à Roland-Garros");
    assert.equal(urls.length, 1, "le résultat est mis en cache");
  });
});

test("rejects unrelated, non-free or logo images", async () => {
  const pages = [
    commonsPage("File:Sunset over the beach.jpg", { ...freeLicense, ImageDescription: "A sunset" }),
    commonsPage("File:Macron Scholz Berlin 2023.jpg", { ...freeLicense, LicenseShortName: "CC BY-NC 2.0", License: "cc-by-nc-2.0" }),
    commonsPage("File:Macron Scholz logo Berlin.png", freeLicense, "image/png"),
    commonsPage("File:Emmanuel Macron 2022.jpg", { ...freeLicense, ImageDescription: "Portrait officiel" }),
  ];
  await withCommons(pages, async () => {
    const image = await findCommonsImage("Diplomatie : Macron reçoit Scholz à Berlin");
    assert.equal(image, null);
  });
});

test("titles without proper nouns never trigger a Commons search", async () => {
  await withCommons([], async urls => {
    assert.equal(await findCommonsImage("Les prix de l'énergie augmentent encore cet hiver"), null);
    assert.equal(urls.length, 0);
  });
});
