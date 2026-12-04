import { invoke } from '@tauri-apps/api/core';
import './style.css';

const form = document.querySelector('#connect-form');
const input = document.querySelector('#server-url');
const button = document.querySelector('#connect');
const status = document.querySelector('#status');

function message(text, kind = '') {
  status.textContent = text;
  status.dataset.kind = kind;
}

async function restoreSavedWorkspace() {
  try {
    const saved = await invoke('get_server_url');
    if (saved) input.value = saved;
  } catch {
    message('تنظیمات دسکتاپ در دسترس نیست. برنامه را دوباره اجرا کن.', 'error');
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  button.disabled = true;
  message('در حال بررسی نشانی و ذخیرهٔ تنظیمات…');
  try {
    await invoke('save_server_url', { url: input.value.trim() });
    await invoke('open_aion');
    message('فضای کاری AION در پنجرهٔ دسکتاپ باز شد.', 'success');
  } catch (error) {
    message(typeof error === 'string' ? error : 'اتصال برقرار نشد. نشانی را بررسی کن.', 'error');
  } finally {
    button.disabled = false;
  }
});

void restoreSavedWorkspace();
