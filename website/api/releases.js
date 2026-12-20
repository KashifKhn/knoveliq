const REPOSITORY = "KashifKhn/knoveliq";
const RELEASES_URL = `https://github.com/${REPOSITORY}/releases`;
const CACHE_SECONDS = 600;

function toSha256(digest) {
  if (typeof digest !== "string") return null;
  const match = digest.match(/^sha256:([a-f0-9]{64})$/i);
  return match ? match[1] : null;
}

function normalizeAsset(asset) {
  if (!asset) return null;
  return {
    name: asset.name,
    size: asset.size,
    url: asset.browser_download_url,
    sha256: toSha256(asset.digest),
    downloads: asset.download_count || 0
  };
}

function findAsset(assets, predicate) {
  return normalizeAsset(assets.find(predicate));
}

function normalizeRelease(release) {
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const apk = findAsset(assets, (asset) => /\.apk$/i.test(asset.name));
  const checksums = findAsset(assets, (asset) => /sha256sums\.txt$/i.test(asset.name));

  return {
    version: release.tag_name,
    name: release.name || release.tag_name,
    url: release.html_url,
    publishedAt: release.published_at,
    prerelease: Boolean(release.prerelease),
    notes: release.body || "",
    apk,
    checksums,
    downloads: apk ? apk.downloads : 0
  };
}

module.exports = async function handler(request, response) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "knoveliq-website"
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  try {
    const githubResponse = await fetch(
      `https://api.github.com/repos/${REPOSITORY}/releases?per_page=20`,
      { headers }
    );
    if (!githubResponse.ok) {
      throw new Error(`GitHub API responded with ${githubResponse.status}`);
    }

    const releases = (await githubResponse.json())
      .filter((release) => !release.draft)
      .map(normalizeRelease)
      .filter((release) => release.apk);

    if (releases.length === 0) {
      throw new Error("No published release with an APK asset was found");
    }

    const payload = {
      repository: `https://github.com/${REPOSITORY}`,
      releasesUrl: RELEASES_URL,
      latest: releases[0],
      releases: releases.slice(0, 8),
      generatedAt: new Date().toISOString()
    };

    response.statusCode = 200;
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.setHeader(
      "Cache-Control",
      `public, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=86400`
    );
    response.end(JSON.stringify(payload));
  } catch (error) {
    response.statusCode = 502;
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.setHeader("Cache-Control", "no-store");
    response.end(
      JSON.stringify({
        error: "Release data is temporarily unavailable",
        releasesUrl: RELEASES_URL
      })
    );
  }
};
