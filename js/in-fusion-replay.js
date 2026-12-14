// Control the existing SVG animations together, including delayed close-ups.
for (const screen of document.querySelectorAll('.fusion-motion .fusion-screen')) {
  const details = screen.closest('details');
  const scene = screen.querySelector('svg');
  if (!scene.getAnimations || screen.querySelector('.fusion-controls')) continue;

  const controls = document.createElement('div');
  controls.className = 'fusion-controls';
  controls.innerHTML = `
    <button type="button" class="fusion-toggle">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path class="fusion-pause-icon" d="M6 4h4v16H6zM14 4h4v16h-4z"/>
        <path class="fusion-play-icon" d="M7 3v18l14-9z"/>
      </svg>
    </button>
    <input type="range" aria-label="动画进度" min="0" step="0.1" value="0">
    <span class="fusion-time"></span>
    <button type="button" class="fusion-replay" title="从头播放" aria-label="从头播放">
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
           stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
        <path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>
      </svg>
    </button>`;
  screen.append(controls);
  const toggle = controls.querySelector('.fusion-toggle');
  const slider = controls.querySelector('input');
  const time = controls.querySelector('.fusion-time');
  const format = ms => {
    const seconds = Math.floor(ms / 1000);
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  };

  let tracks, clock, duration, frame;
  let playing = false;
  let resumeAfterDrag = false;

  function update() {
    const position = Math.min(clock.currentTime, duration);
    slider.value = position / 1000;
    const stamp = format(position) + ' / ' + format(duration);
    if (time.textContent !== stamp) time.textContent = stamp;
    slider.setAttribute('aria-valuetext', (position / 1000).toFixed(1) + ' 秒，共 ' + duration / 1000 + ' 秒');
    if (position >= duration) playing = false;
    const label = playing ? '暂停' : position >= duration ? '重新播放' : '播放';
    if (toggle.title !== label) {
      toggle.title = label;
      toggle.setAttribute('aria-label', label);
      toggle.classList.toggle('is-playing', playing);
    }
  }

  function tick() {
    update();
    if (playing) frame = requestAnimationFrame(tick);
  }

  function setPlayback(run, position = clock.currentTime) {
    cancelAnimationFrame(frame);
    playing = run && position < duration;
    for (const { animation, end } of tracks) {
      animation.pause();
      animation.currentTime = Math.min(end, position);
      // Playing a finished animation would rewind it to its first frame.
      if (playing && position < end) animation.play();
    }
    tick();
  }

  function onToggle() {
    cancelAnimationFrame(frame);
    resumeAfterDrag = false;
    if (!details.open) return;
    tracks = scene.getAnimations({ subtree: true }).map(animation => ({
      animation, end: animation.effect.getComputedTiming().endTime
    })).sort((a, b) => b.end - a.end);
    controls.hidden = !tracks.length;
    if (!tracks.length) return;
    clock = tracks[0].animation;
    duration = tracks[0].end;
    slider.max = duration / 1000;
    setPlayback(!matchMedia('(prefers-reduced-motion: reduce)').matches, 0);
  }

  details.addEventListener('toggle', onToggle);
  if (details.open) onToggle();
  controls.querySelector('.fusion-replay').addEventListener('click', () => setPlayback(true, 0));
  toggle.addEventListener('click', () => {
    setPlayback(!playing, clock.currentTime >= duration ? 0 : clock.currentTime);
  });
  slider.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    slider.setPointerCapture(event.pointerId);
    resumeAfterDrag = playing;
    setPlayback(false);
  });
  slider.addEventListener('input', () => setPlayback(playing, slider.valueAsNumber * 1000));
  slider.addEventListener('lostpointercapture', () => {
    if (resumeAfterDrag && details.open) setPlayback(true);
    resumeAfterDrag = false;
  });
}
