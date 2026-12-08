// Встраивание официального плеера YouTube (видео не скачивается).

export function parseVideoId(url) {
  const s = (url || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

let ytPromise = null;
export function loadYT() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!ytPromise) {
    ytPromise = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve(window.YT);
      };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { ytPromise = null; reject(new Error('YouTube API не загрузился')); };
      document.head.appendChild(s);
    });
  }
  return ytPromise;
}

export function ytErrorText(code) {
  if (code === 101 || code === 150 || code === 153)
    return 'Владелец запретил встраивать это видео на другие сайты. Попробуйте другое видео с этой песней (например, lyric video или запись выступления).';
  if (code === 100) return 'Видео не найдено или удалено.';
  if (code === 2) return 'Неверная ссылка на видео.';
  return 'Ошибка плеера YouTube (код ' + code + ').';
}
