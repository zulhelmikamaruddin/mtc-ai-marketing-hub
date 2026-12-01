import { decryptSecret } from '../security/crypto.ts';
import type { TelegramInlineButton } from './pa-engine.ts';

export interface TelegramSendResult {
  ok: boolean;
  adapterMode: 'mock_adapter' | 'live_api';
  telegramMessageId?: number;
  errorCode?: string;
  errorMessage?: string;
}

/**
 * Sends a private Telegram PA message.
 * Stays safely in `mock_adapter` mode unless LIVE_TELEGRAM_PA_ENABLED === 'true'
 * and a valid encrypted bot token is present. Never logs or returns raw tokens.
 */
export async function sendTelegramPaMessage(params: {
  encryptedBotToken?: string | null;
  chatId: string;
  text: string;
  inlineKeyboard?: TelegramInlineButton[][];
}): Promise<TelegramSendResult> {
  const liveEnabled = process.env.LIVE_TELEGRAM_PA_ENABLED === 'true';

  if (!liveEnabled || !params.encryptedBotToken) {
    return {
      ok: true,
      adapterMode: 'mock_adapter',
      telegramMessageId: Math.floor(100000 + Math.random() * 900000),
    };
  }

  try {
    const botToken = decryptSecret(params.encryptedBotToken);
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: params.chatId,
        text: params.text,
        parse_mode: 'Markdown',
        reply_markup: params.inlineKeyboard
          ? { inline_keyboard: params.inlineKeyboard }
          : undefined,
      }),
    });

    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      result?: { message_id?: number };
      error_code?: number;
      description?: string;
    } | null;

    if (!res.ok || !json?.ok) {
      return {
        ok: false,
        adapterMode: 'live_api',
        errorCode: String(json?.error_code || res.status),
        errorMessage: json?.description || 'Gagal menghantar mesej Telegram.',
      };
    }

    return {
      ok: true,
      adapterMode: 'live_api',
      telegramMessageId: json.result?.message_id,
    };
  } catch (err) {
    return {
      ok: false,
      adapterMode: 'live_api',
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : 'Ralat rangkaian Telegram.',
    };
  }
}
