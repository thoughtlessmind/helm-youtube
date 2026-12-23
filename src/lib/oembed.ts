import { watchUrl } from './queue';

/** A video's title and channel from YouTube's oEmbed; null when it won't say (private, removed, embedding off, offline). */
export async function videoInfo(videoId: string): Promise<{ title: string; channelName: string } | null> {
  try {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watchUrl(videoId))}`);
    const o = res.ok ? await res.json() : null;
    return o?.title ? { title: o.title, channelName: o.author_name ?? '' } : null;
  } catch {
    return null;
  }
}
