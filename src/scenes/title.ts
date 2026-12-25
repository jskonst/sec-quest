import { assetUrl } from '../core/assets';
import type { Game, Scene } from '../core/game';

/** Responsive title page, independent of the landscape gameplay canvas. */
export class TitleScene implements Scene {
  private screen: HTMLElement | null = null;
  constructor(private game: Game) {}

  enter(): void {
    const screen = document.createElement('main');
    screen.className = 'sq-title';
    screen.setAttribute('aria-labelledby', 'sq-title-heading');
    const art = document.createElement('img');
    art.className = 'sq-title-art';
    art.src = assetUrl(import.meta.env.BASE_URL, 'title_adventure.webp');
    art.alt = 'Герои пиксельного приключения в солнечном городе';
    art.addEventListener('error', () => {
      art.hidden = true;
      screen.classList.add('sq-title-no-art');
    }, { once: true });
    const details = document.createElement('section');
    details.className = 'sq-title-details';
    const label = document.createElement('p');
    label.className = 'sq-title-kicker';
    label.textContent = 'ПРИКЛЮЧЕНИЕ · 10–13 ЛЕТ';
    const title = document.createElement('h1');
    title.id = 'sq-title-heading';
    title.textContent = 'SEC//QUEST';
    const subtitle = document.createElement('p');
    subtitle.className = 'sq-title-subtitle';
    subtitle.textContent = 'Безопасность — это просто';
    const tagline = document.createElement('p');
    tagline.className = 'sq-title-tagline';
    tagline.textContent = 'Пиксельная игра о личной безопасности. Исследуй мир, знакомься с героями и учись принимать безопасные решения.';
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'sq-title-play';
    play.textContent = 'Играть →';
    play.addEventListener('click', () => {
      play.disabled = true;
      this.game.go('levelSelect');
    });
    const attribution = document.createElement('p');
    attribution.className = 'sq-title-credit';
    attribution.textContent = 'Неофициальная игра по мотивам беседы волонтёров-поисковиков «Безопасность — это просто».';
    details.append(label, title, subtitle, tagline, play, attribution);
    screen.append(art, details);
    this.screen = screen;
    this.game.canvas.inert = true;
    document.body.classList.add('sq-title-open');
    document.body.append(screen);
    play.focus({ preventScroll: true });
  }

  leave(): void {
    this.screen?.remove();
    this.screen = null;
    document.body.classList.remove('sq-title-open');
    this.game.canvas.inert = false;
    this.game.canvas.focus({ preventScroll: true });
  }

  update(): void {}
  render(): void {}
}
