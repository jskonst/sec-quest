// Фоновая музыка: один трек по кругу. Браузеры не дают играть звук до первого
// действия пользователя, поэтому стартуем по первому клику/касанию/клавише.
// Кнопка 🔊/🔇 в углу и клавиша M выключают звук; выбор запоминается.

const KEY = 'sec-quest:music-muted';
const VOLUME = 0.35;

export function setupMusic(base: string, canvas: HTMLCanvasElement): void {
  const probe = document.createElement('audio');
  const ext = probe.canPlayType('audio/ogg; codecs=vorbis') ? 'ogg' : 'mp3';
  const audio = new Audio(base + 'audio/music_bg.' + ext);
  audio.loop = true;
  audio.volume = VOLUME;
  audio.preload = 'auto';
  (window as unknown as { __music: HTMLAudioElement }).__music = audio; // для отладки
  let muted = localStorage.getItem(KEY) === '1';

  const btn = document.createElement('button');
  btn.id = 'music-toggle';
  btn.type = 'button';
  const render = () => {
    btn.textContent = muted ? '🔇' : '🔊';
    btn.title = muted ? 'Включить музыку (M)' : 'Выключить музыку (M)';
    btn.setAttribute('aria-label', btn.title);
  };
  render();
  document.body.appendChild(btn);

  const tryPlay = () => {
    if (!muted && audio.paused) void audio.play().catch(() => {});
  };
  const toggle = () => {
    muted = !muted;
    localStorage.setItem(KEY, muted ? '1' : '0');
    if (muted) audio.pause();
    else tryPlay();
    render();
  };

  btn.addEventListener('pointerdown', (e) => e.stopPropagation());
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggle();
    if (e.detail > 0 && !canvas.inert) canvas.focus();
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM' && !e.repeat) toggle();
    else tryPlay();
  });
  window.addEventListener('pointerdown', tryPlay);
  // Вкладка скрыта — пауза, вернулись — продолжаем.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.pause();
    else if (audio.currentTime > 0) tryPlay();
  });
}
