export function describeChannelSync(channel, paused) {
  if (paused.has(channel.id))
    return { color: '#f87171', text: paused.get(channel.id) + ' Your imported videos are saved.' };
  const status = channel.sync_status || 'pending';
  const processed = Number(channel.sync_processed_count || 0);
  const total = Number(channel.source_video_count || 0);
  if (status === 'ready') {
    const playable = Number(channel.catalog_video_count || 0);
    const unavailable = Number(channel.unavailable_video_count || 0);
    return {
      color: '#34d399',
      text: `${playable.toLocaleString()} playable video${playable === 1 ? '' : 's'}${total ? ` from ${total.toLocaleString()} public uploads` : ''}${unavailable ? ` · ${unavailable.toLocaleString()} unavailable skipped` : ''}${channel.exclude_shorts !== 0 && channel.shorts_video_count ? ` · ${Number(channel.shorts_video_count).toLocaleString()} Shorts hidden` : ''}${channel.exclude_shorts !== 0 && channel.unverified_video_count ? ` · ${Number(channel.unverified_video_count).toLocaleString()} awaiting Shorts verification` : ''}`,
    };
  }
  if (status === 'syncing') {
    return {
      color: '#38bdf8',
      text: `Importing uploads${total ? ` · ${processed.toLocaleString()} of ${total.toLocaleString()}` : processed ? ` · ${processed.toLocaleString()} found` : ''}…`,
    };
  }
  if (status === 'screening') {
    return {
      color: '#fbbf24',
      text: `Screening videos and removing Shorts${total ? ` · ${processed.toLocaleString()} of ${total.toLocaleString()}` : ''}…`,
    };
  }
  if (status === 'error') {
    return {
      color: '#f87171',
      text: `Sync needs attention: ${channel.sync_error || 'Unknown YouTube error'}`,
    };
  }
  return { color: '#a78bfa', text: 'Complete channel sync queued…' };
}

export function channelSyncActive(channel, paused) {
  return !paused.has(channel.id) && ['pending', 'syncing', 'screening'].includes(channel.sync_status || 'pending');
}
