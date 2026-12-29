// The regular video library has its own approval and recipient rules.
// Reuse the Learning Videos link parser only. Never send this list to its API.
export async function reviewVideos(parsed, library, metadata) {
  if (!Array.isArray(library)) throw Error('Could not check your video library. Try again.');
  const existing = new Map(library.map(video => [video.youtube_id, video]));
  const ids = parsed.ids.filter(id => !existing.has(id));
  const entries = ids.map(youtube_id => ({ youtube_id, title: '', channel: '', selected: true }));
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(3, entries.length) }, async () => {
    while (next < entries.length) {
      const item = entries[next++];
      try {
        const info = await metadata(item.youtube_id);
        item.title = info?.title || '';
        item.channel = info?.author_name || '';
      } catch { /* Parents can enter a title if public metadata is missing. */ }
    }
  }));
  const reviewed = new Map(entries.map(item => [item.youtube_id, item]));
  for (const youtube_id of parsed.ids) {
    const video = existing.get(youtube_id);
    if (video?.id && video.active && video.screened && !video.is_global && video.title?.trim()) {
      reviewed.set(youtube_id, { youtube_id, title:video.title, channel:video.channel || '',
        selected:true, savedId:video.id, inLibrary:true });
    }
  }
  return { entries:parsed.ids.map(id => reviewed.get(id)).filter(Boolean), existing:parsed.ids.length - ids.length };
}

// Serialize writes to the family library. A failed assignment can be retried
// using the saved row ID, without creating or approving the video again.
export async function saveVideos(entries, audience, request, progress) {
  if ((audience.ids.length || audience.global) && !audience.screened) throw Error('Preview and approve the selected videos before sharing.');
  for (const item of entries) {
    if (!item.selected || item.done) continue;
    item.error = '';
    try {
      if (!item.title.trim()) throw Error('Enter a title or uncheck this video.');
      if (!item.savedId) {
        const result = await request('videos', {
          youtube_id: item.youtube_id, title: item.title.trim(), channel: item.channel.trim(),
          screened: audience.screened, is_global: !!audience.global
        });
        if (!result?.success || !result.id) throw Error('Could not confirm the save. Check the library.');
        item.savedId = result.id;
      }
      if (!audience.global && audience.ids.length) {
        const grant = await request('assign-many', { video_id: item.savedId, student_ids: audience.ids });
        if (!grant?.success || grant.studentCount !== audience.ids.length) throw Error('Could not confirm access.');
      }
      item.done = true;
    } catch (error) {
      item.error = (item.savedId ? 'Saved to library. Sharing failed. ' : '') + (error.message || 'Please retry.');
    }
    progress(item);
  }
}
