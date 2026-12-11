<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <meta name="theme-color" content="#071318" />
  <title>Pankhi — Live Audio Club</title>
  <script src="/socket.io/socket.io.js"></script>
  <script src="https://download.agora.io/sdk/release/AgoraRTC_N-4.22.0.js"></script>
  <style>
    :root {
      --bg-base: #061015;
      --bg-elev: #0c1d24;
      --surface: rgba(13, 31, 38, 0.82);
      --surface-hi: rgba(20, 48, 58, 0.9);
      --border: rgba(45, 212, 191, 0.18);
      --primary: #0d9488;
      --primary-hi: #14b8a6;
      --accent: #f59e0b;
      --success: #22c55e;
      --danger: #ef4444;
      --ink: #f1f5f9;
      --muted: #94a3b8;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      -webkit-tap-highlight-color: transparent;
    }

    button, .gender-card, .hub-card, .live-room-card, .gift-btn, .emoji-btn, .dock-btn, .inbox-row, .lang-opt {
      touch-action: manipulation;
    }

    button:active, .gender-card:active, .hub-card:active, .live-room-card:active, .inbox-row:active, .lang-opt:active {
      transform: scale(0.97);
    }

    body {
      min-height: 100vh;
      background:
        radial-gradient(circle at 12% 8%, rgba(20, 184, 166, 0.2), transparent 38%),
        radial-gradient(circle at 88% 15%, rgba(245, 158, 11, 0.14), transparent 40%),
        linear-gradient(180deg, var(--bg-elev), var(--bg-base) 72%);
      color: var(--ink);
      padding-bottom: 84px;
    }

    .wrap {
      max-width: 480px;
      margin: 0 auto;
      padding: 10px 12px;
    }

    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 12px;
      border-radius: 18px;
      background: var(--surface);
      border: 1px solid var(--border);
      backdrop-filter: blur(14px);
      margin-bottom: 10px;
      gap: 8px;
    }

    .logo-group {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .dp-circle {
      width: 40px;
      height: 40px;
      border-radius: 13px;
      background: linear-gradient(135deg, var(--primary), #0284c7);
      display: grid;
      place-items: center;
      font-size: 16px;
      font-weight: 900;
      overflow: hidden;
      border: 1px solid rgba(255, 255, 255, 0.22);
      flex-shrink: 0;
      cursor: pointer;
    }

    .dp-circle img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .app-name {
      font-size: 16px;
      font-weight: 900;
      color: #5eead4;
    }

    .app-tag {
      font-size: 11px;
      color: var(--muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .header-right {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }

    .wallet-chip {
      padding: 6px 10px;
      border-radius: 11px;
      font-size: 11px;
      font-weight: 800;
      color: #fcd34d;
      background: rgba(245, 158, 11, 0.14);
      border: 1px solid rgba(245, 158, 11, 0.38);
      white-space: nowrap;
    }

    .panel {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 12px;
      margin-bottom: 10px;
      backdrop-filter: blur(14px);
    }

    .panel-title {
      font-size: 14px;
      font-weight: 800;
      margin-bottom: 8px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }

    .hub-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
      margin-bottom: 10px;
    }

    .hub-card {
      padding: 11px 8px;
      border-radius: 14px;
      border: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.03);
      color: var(--ink);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      text-align: center;
    }

    .hub-card.active-mode {
      border-color: var(--primary-hi);
      background: rgba(20, 184, 166, 0.18);
    }

    .hub-card.coming-soon {
      opacity: 0.85;
    }

    .soon-tag {
      font-size: 9px;
      font-weight: 900;
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(245, 158, 11, 0.18);
      color: var(--accent);
    }

    .checkin-box {
      padding: 11px;
      border-radius: 16px;
      border: 1px solid rgba(245, 158, 11, 0.35);
      background: linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(13, 148, 136, 0.12));
      margin-bottom: 10px;
    }

    .checkin-grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 4px;
      margin: 8px 0 9px;
    }

    .checkin-day {
      padding: 6px 2px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: rgba(6, 16, 21, 0.65);
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1px;
    }

    .checkin-day.done {
      border-color: rgba(34, 197, 94, 0.55);
      background: rgba(34, 197, 94, 0.16);
    }

    .checkin-day.today {
      border-color: var(--accent);
      background: rgba(245, 158, 11, 0.24);
      box-shadow: 0 0 10px rgba(245, 158, 11, 0.25);
    }

    .live-rooms-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 10px;
    }

    .live-room-card {
      padding: 11px 12px;
      border-radius: 14px;
      border: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.03);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      cursor: pointer;
    }

    .live-room-card.current-room {
      border-color: var(--primary-hi);
      background: rgba(20, 184, 166, 0.14);
    }

    .empty-room-notice {
      padding: 12px;
      border-radius: 14px;
      border: 1px dashed rgba(245, 158, 11, 0.45);
      background: rgba(245, 158, 11, 0.08);
      color: #fcd34d;
      font-size: 12px;
      font-weight: 800;
      line-height: 1.45;
      text-align: center;
    }

    .input-group {
      margin-bottom: 10px;
    }

    .input-label {
      display: block;
      font-size: 12px;
      color: var(--muted);
      margin-bottom: 5px;
      font-weight: 600;
    }

    input, select {
      width: 100%;
      padding: 10px 12px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: rgba(6, 16, 21, 0.85);
      color: var(--ink);
      font-size: 13px;
      outline: none;
    }

    .otp-row {
      display: flex;
      gap: 8px;
      align-items: center;
    }

    .otp-row input {
      flex: 1;
      min-width: 0;
    }

    .otp-status-msg {
      margin-top: 5px;
      font-size: 11px;
      font-weight: 700;
      color: #5eead4;
      min-height: 14px;
    }

    .otp-status-msg.err {
      color: #fca5a5;
    }

    .otp-status-msg.ok {
      color: #86efac;
    }

    .dp-actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }

    .gender-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }

    .gender-card {
      padding: 10px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.03);
      color: var(--ink);
      font-weight: 800;
      font-size: 13px;
      cursor: pointer;
    }

    .gender-card.selected {
      border-color: var(--primary-hi);
      background: rgba(20, 184, 166, 0.22);
    }

    .cta-btn {
      width: 100%;
      padding: 12px;
      border: none;
      border-radius: 13px;
      background: linear-gradient(135deg, var(--primary), #0284c7);
      color: #fff;
      font-size: 14px;
      font-weight: 900;
      cursor: pointer;
    }

    .pill-btn {
      padding: 6px 10px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--surface-hi);
      color: var(--ink);
      font-size: 11px;
      font-weight: 800;
      cursor: pointer;
      text-decoration: none;
      display: inline-block;
      text-align: center;
      white-space: nowrap;
    }

    .pill-btn:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }

    .pill-btn.live-pulse {
      border-color: var(--success);
      background: rgba(34, 197, 94, 0.16);
      color: #86efac;
    }

    .pill-btn.muted-state {
      border-color: var(--danger);
      background: rgba(239, 68, 68, 0.16);
      color: #fca5a5;
    }

    .voice-verify-box {
      padding: 11px;
      border-radius: 14px;
      border: 1px solid var(--border);
      background: rgba(20, 184, 166, 0.08);
      margin-bottom: 10px;
    }

    .lock-alert {
      margin-top: 10px;
      padding: 11px;
      border-radius: 14px;
      border: 1px solid rgba(239, 68, 68, 0.6);
      background: rgba(239, 68, 68, 0.14);
      font-size: 12px;
      line-height: 1.45;
    }

    .wa-support-bar {
      margin-top: 10px;
      padding: 9px 11px;
      border-radius: 12px;
      border: 1px solid rgba(34, 197, 94, 0.35);
      background: rgba(34, 197, 94, 0.08);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 11px;
      flex-wrap: wrap;
    }

    .stage-box {
      padding: 8px 10px;
      border-radius: 14px;
      background: rgba(20, 184, 166, 0.09);
      border: 1px solid var(--border);
      margin-bottom: 8px;
      position: relative;
      overflow: hidden;
    }

    .host-2-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 7px;
      margin-top: 5px;
    }

    .host-seat-card {
      position: relative;
      padding: 6px 5px;
      border-radius: 13px;
      border: 1px dashed rgba(245, 158, 11, 0.45);
      background: rgba(255, 255, 255, 0.03);
      text-align: center;
      cursor: pointer;
      min-height: 82px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      gap: 2px;
      transition: border-color 0.2s, box-shadow 0.2s, transform 0.2s;
    }

    .host-seat-card.filled {
      border: 1px solid var(--accent);
      background: rgba(245, 158, 11, 0.14);
    }

    .mini-avatar {
      position: relative;
      width: 40px;
      height: 40px;
      border-radius: 12px;
      background: linear-gradient(135deg, var(--primary), var(--accent));
      display: grid;
      place-items: center;
      font-size: 15px;
      font-weight: 900;
      overflow: hidden;
      flex-shrink: 0;
      cursor: pointer;
    }

    .host-seat-card .mini-avatar {
      width: 30px;
      height: 30px;
      border-radius: 10px;
      font-size: 12px;
    }

    .mini-avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .seats-6 {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
      margin-bottom: 8px;
    }

    .seat-slot {
      position: relative;
      min-height: 84px;
      padding: 5px 4px;
      border-radius: 13px;
      border: 1px dashed rgba(255, 255, 255, 0.2);
      background: rgba(255, 255, 255, 0.03);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      text-align: center;
      cursor: pointer;
      transition: border-color 0.2s, box-shadow 0.2s, transform 0.2s;
    }

    .seat-slot.occupied {
      border: 1px solid var(--primary-hi);
      background: rgba(20, 184, 166, 0.14);
    }

    .speaking-active {
      border-color: #22c55e !important;
      box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.55), 0 0 16px rgba(34, 197, 94, 0.45) !important;
      animation: speakerPulse 0.9s infinite alternate;
    }

    @keyframes speakerPulse {
      from { transform: scale(1); }
      to { transform: scale(1.02); }
    }

    .mic-indicator-pill {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 18px;
      font-size: 10px;
      font-weight: 800;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.72);
      border: 1px solid rgba(148, 163, 184, 0.35);
      color: #cbd5e1;
      transition: all 0.15s ease;
    }

    .mic-indicator-pill.speaking {
      background: rgba(34, 197, 94, 0.32);
      border-color: #22c55e;
      color: #86efac;
      box-shadow: 0 0 10px rgba(34, 197, 94, 0.75);
    }

    .mic-indicator-pill.muted {
      background: rgba(239, 68, 68, 0.18);
      border-color: rgba(239, 68, 68, 0.45);
      color: #fca5a5;
    }

    .music-player-box {
      padding: 8px 10px;
      border-radius: 14px;
      border: 1px solid var(--border);
      background: rgba(12, 29, 36, 0.85);
      margin-bottom: 8px;
    }

    .music-track-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 7px 9px;
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.06);
      margin-bottom: 5px;
    }

    .dp-expression-overlay {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      background: rgba(6, 16, 21, 0.56);
      backdrop-filter: blur(1px);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      z-index: 9;
      pointer-events: none;
      animation: expressionPop 1.4s ease forwards;
    }

    .dp-expression-emoji {
      font-size: 38px;
      line-height: 1;
      filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.65));
    }

    .buzzing-fly-badge {
      position: absolute;
      top: 4px;
      right: 6px;
      font-size: 16px;
      animation: flyBuzzMove 0.45s infinite alternate ease-in-out;
    }

    @keyframes flyBuzzMove {
      0% { transform: translate(0, 0) rotate(-12deg); }
      50% { transform: translate(-5px, -4px) rotate(10deg); }
      100% { transform: translate(4px, 3px) rotate(-8deg); }
    }

    .dp-expression-tag {
      margin-top: 2px;
      font-size: 9px;
      font-weight: 900;
      color: #fff;
      background: rgba(13, 148, 136, 0.85);
      padding: 1px 6px;
      border-radius: 999px;
      max-width: 92%;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    @keyframes expressionPop {
      0% { opacity: 0; transform: scale(0.6); }
      18% { opacity: 1; transform: scale(1.08); }
      75% { opacity: 1; transform: scale(1); }
      100% { opacity: 0; transform: scale(0.92); }
    }

    .flying-gift-item {
      position: fixed;
      z-index: 120;
      pointer-events: none;
      display: flex;
      flex-direction: column;
      align-items: center;
      transform: translate(-50%, -50%);
      transition: left 0.75s cubic-bezier(0.22, 1, 0.36, 1), top 0.75s cubic-bezier(0.22, 1, 0.36, 1), transform 0.75s ease, opacity 0.25s ease 0.65s;
    }

    .flying-gift-emoji {
      font-size: 36px;
      filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.65));
    }

    .flying-gift-label {
      margin-top: 2px;
      font-size: 10px;
      font-weight: 900;
      color: #fff;
      background: rgba(245, 158, 11, 0.92);
      padding: 2px 8px;
      border-radius: 999px;
      white-space: nowrap;
    }

    .room-gift-banner {
      margin-bottom: 6px;
      padding: 7px 10px;
      border-radius: 12px;
      background: linear-gradient(90deg, rgba(20, 184, 166, 0.22), rgba(245, 158, 11, 0.22));
      border: 1px solid rgba(94, 234, 212, 0.45);
      color: #f8fafc;
      font-size: 11px;
      font-weight: 800;
      text-align: center;
    }

    .recipient-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 6px;
      padding: 6px 8px;
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--border);
    }

    .recipient-bar select {
      padding: 5px 8px;
      font-size: 11px;
      border-radius: 9px;
      flex: 1;
      max-width: 210px;
    }

    .seat-title {
      font-size: 11px;
      font-weight: 800;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .seat-sub {
      font-size: 9px;
      color: var(--muted);
    }

    .timer-badge {
      font-size: 9px;
      font-weight: 800;
      color: #5eead4;
      background: rgba(20, 184, 166, 0.16);
      padding: 1px 5px;
      border-radius: 999px;
    }

    .gifts-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 5px;
      margin-bottom: 6px;
    }

    .gift-btn {
      padding: 5px 2px;
      border-radius: 10px;
      border: 1px solid rgba(245, 158, 11, 0.35);
      background: rgba(245, 158, 11, 0.08);
      color: var(--ink);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1px;
      font-size: 9px;
      font-weight: 800;
    }

    .gift-btn.chappal-btn {
      border-color: rgba(239, 68, 68, 0.45);
      background: rgba(239, 68, 68, 0.12);
    }

    .gift-breakdown-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 5px;
      margin-top: 8px;
    }

    .gift-mini-card {
      padding: 6px 2px;
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--border);
      text-align: center;
      font-size: 10px;
      font-weight: 800;
    }

    .reaction-bar {
      display: flex;
      gap: 6px;
      margin-bottom: 6px;
    }

    .emoji-btn {
      flex: 1;
      padding: 5px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.04);
      font-size: 14px;
      cursor: pointer;
    }

    .chat-stream {
      max-height: 115px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 5px;
      margin-bottom: 6px;
      padding: 3px;
    }

    .msg-row {
      display: flex;
      flex-direction: column;
      max-width: 82%;
    }

    .msg-row.mine {
      align-self: flex-end;
      align-items: flex-end;
    }

    .msg-row.theirs {
      align-self: flex-start;
      align-items: flex-start;
    }

    .chat-bubble {
      padding: 6px 10px;
      border-radius: 13px;
      background: rgba(255, 255, 255, 0.07);
      border: 1px solid rgba(255, 255, 255, 0.1);
      font-size: 11px;
      line-height: 1.35;
      word-break: break-word;
    }

    .msg-row.mine .chat-bubble {
      background: rgba(13, 148, 136, 0.34);
      border-color: var(--primary-hi);
    }

    /* White DM Chat Screen & WhatsApp-Style Ticks */
    .full-dm-overlay {
      position: fixed;
      inset: 0;
      z-index: 92;
      background: #ffffff;
      color: #0f172a;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 12px 12px 14px;
    }

    .full-dm-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding-bottom: 10px;
      border-bottom: 1px solid #e2e8f0;
      background: #ffffff;
    }

    .full-dm-stream {
      flex: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin: 10px 0;
      padding: 6px 2px;
      background: #ffffff;
    }

    .dm-bubble-mine {
      padding: 8px 11px;
      border-radius: 14px 14px 4px 14px;
      background: #dcfce7;
      border: 1px solid #bbf7d0;
      color: #0f172a;
      font-size: 13px;
      line-height: 1.38;
      word-break: break-word;
    }

    .dm-bubble-theirs {
      padding: 8px 11px;
      border-radius: 14px 14px 14px 4px;
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      color: #0f172a;
      font-size: 13px;
      line-height: 1.38;
      word-break: break-word;
    }

    .dm-meta-row {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 4px;
      margin-top: 2px;
      font-size: 10px;
      color: #64748b;
    }

    .dm-tick-single {
      color: #64748b;
      font-weight: 800;
      font-size: 11px;
    }

    .dm-tick-read {
      color: #0284c7;
      font-weight: 900;
      font-size: 11px;
    }

    .dm-input-bar {
      display: flex;
      gap: 6px;
      align-items: center;
      background: #ffffff;
      padding-top: 6px;
      border-top: 1px solid #e2e8f0;
    }

    .dm-input-bar input {
      background: #f8fafc;
      color: #0f172a;
      border: 1px solid #cbd5e1;
    }

    .chat-form {
      display: flex;
      gap: 6px;
      align-items: center;
    }

    .seat-lock-banner {
      padding: 8px 10px;
      border-radius: 11px;
      background: rgba(245, 158, 11, 0.11);
      border: 1px dashed rgba(245, 158, 11, 0.45);
      color: #fcd34d;
      font-size: 11px;
      font-weight: 800;
      text-align: center;
    }

    .filter-chips {
      display: flex;
      gap: 6px;
      margin-bottom: 10px;
      flex-wrap: wrap;
    }

    .filter-chip {
      padding: 5px 11px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.04);
      color: var(--muted);
      font-size: 11px;
      font-weight: 800;
      cursor: pointer;
    }

    .filter-chip.active {
      background: var(--primary);
      border-color: var(--primary-hi);
      color: #fff;
    }

    .inbox-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 8px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      gap: 10px;
      cursor: pointer;
    }

    .inbox-row:last-child {
      border-bottom: none;
    }

    .person-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 12px;
      border-radius: 14px;
      border: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.04);
      margin-bottom: 8px;
      gap: 8px;
      flex-wrap: wrap;
    }

    .status-dot {
      font-size: 11px;
      font-weight: 800;
    }

    .status-online {
      color: #86efac;
    }

    .status-offline {
      color: #64748b;
    }

    .friend-badge {
      font-size: 10px;
      font-weight: 900;
      padding: 2px 8px;
      border-radius: 999px;
      color: #5eead4;
      background: rgba(20, 184, 166, 0.16);
      border: 1px solid rgba(20, 184, 166, 0.4);
    }

    .full-page-overlay {
      position: fixed;
      inset: 0;
      z-index: 90;
      background: linear-gradient(180deg, #0d222b, #061015 80%);
      overflow-y: auto;
      padding: 16px 16px 40px;
    }

    .profile-stats-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
      margin: 12px 0;
    }

    .profile-stat-card {
      padding: 10px;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--border);
      text-align: center;
      cursor: pointer;
    }

    .profile-stat-num {
      font-size: 17px;
      font-weight: 900;
      color: #5eead4;
    }

    .profile-stat-lbl {
      font-size: 11px;
      color: var(--muted);
      margin-top: 2px;
      font-weight: 700;
    }

    .pack-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 11px 12px;
      border-radius: 14px;
      border: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.04);
      margin-bottom: 8px;
      gap: 8px;
    }

    .pack-item.selected-pack {
      border-color: var(--accent);
      background: rgba(245, 158, 11, 0.14);
    }

    .upi-copy-box {
      padding: 10px 12px;
      border-radius: 13px;
      border: 1px solid var(--border);
      background: rgba(20, 184, 166, 0.08);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
      flex-wrap: wrap;
    }

    .qr-grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-bottom: 10px;
    }

    .qr-card {
      padding: 10px;
      border-radius: 13px;
      border: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.04);
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    }

    .qr-card img {
      width: 130px;
      height: 130px;
      max-width: 100%;
      object-fit: contain;
      border-radius: 10px;
      background: #fff;
      padding: 4px;
    }

    .qr-preview-box {
      margin-top: 8px;
      padding: 8px;
      border-radius: 12px;
      border: 1px dashed var(--border);
      background: rgba(255, 255, 255, 0.03);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .qr-preview-box img {
      width: 68px;
      height: 68px;
      object-fit: contain;
      background: #fff;
      border-radius: 8px;
      padding: 3px;
    }

    .user-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 10px;
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.04);
      font-size: 12px;
      margin-bottom: 6px;
      gap: 8px;
      flex-wrap: wrap;
    }

    .lang-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
      margin-bottom: 10px;
    }

    .lang-opt {
      padding: 9px 11px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.04);
      color: var(--ink);
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
      text-align: left;
    }

    .lang-opt.active-lang {
      border-color: var(--primary-hi);
      background: rgba(20, 184, 166, 0.18);
      color: #5eead4;
    }

    .ring-modal {
      position: fixed;
      inset: 0;
      background: rgba(4, 11, 15, 0.86);
      backdrop-filter: blur(10px);
      z-index: 60;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 18px;
    }

    .ring-card {
      width: 100%;
      max-width: 360px;
      background: var(--bg-elev);
      border: 1px solid var(--border);
      border-radius: 22px;
      padding: 22px 18px;
      text-align: center;
    }

    .full-call-overlay {
      position: fixed;
      inset: 0;
      z-index: 80;
      background: linear-gradient(180deg, #0b222b, #040b0e 78%);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      padding: 36px 20px 42px;
      text-align: center;
    }

    .call-pulse-ring {
      width: 104px;
      height: 104px;
      border-radius: 32px;
      padding: 5px;
      background: linear-gradient(135deg, var(--primary-hi), var(--accent));
      margin: 0 auto 16px;
    }

    .call-controls-bar {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 20px;
      width: 100%;
      max-width: 360px;
    }

    .call-circle-btn {
      width: 58px;
      height: 58px;
      border-radius: 18px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: rgba(255, 255, 255, 0.1);
      color: #fff;
      font-size: 22px;
      display: grid;
      place-items: center;
      cursor: pointer;
    }

    .call-circle-btn.end-call {
      width: 66px;
      height: 66px;
      border: none;
      background: var(--danger);
    }

    .call-circle-btn.muted {
      background: rgba(239, 68, 68, 0.28);
      border-color: #f87171;
    }

    .dock {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(6, 16, 21, 0.96);
      border-top: 1px solid var(--border);
      backdrop-filter: blur(14px);
      display: flex;
      justify-content: space-around;
      padding: 8px 6px;
      z-index: 30;
    }

    .dock-btn {
      background: none;
      border: none;
      color: var(--muted);
      font-size: 10px;
      font-weight: 800;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      cursor: pointer;
    }

    .dock-btn.active {
      color: #5eead4;
    }

    .hidden {
      display: none !important;
    }

    .toast-banner {
      position: fixed;
      top: 14px;
      left: 50%;
      transform: translateX(-50%);
      background: var(--bg-elev);
      border: 1px solid var(--primary-hi);
      color: var(--ink);
      padding: 9px 16px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 800;
      z-index: 95;
      max-width: 92vw;
      text-align: center;
    }
  </style>
</head>
<body>
  <div id="toastBanner" class="toast-banner hidden"></div>
  <audio id="roomMusicAudioEl" preload="auto" playsinline style="display:none;"></audio>

  <div id="userProfileModal" class="full-page-overlay hidden">
    <div style="max-width:480px; margin:0 auto;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <button type="button" class="pill-btn" style="padding:8px 14px; font-size:12px;" onclick="closeUserProfileModal()">← Back</button>
        <span class="friend-badge" id="modalProfileRoleBadge">Member</span>
      </div>

      <div class="panel">
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
          <div class="dp-circle" style="width:62px; height:62px; font-size:24px;" id="modalProfileDp">P</div>
          <div style="min-width:0;">
            <div style="font-size:18px; font-weight:900; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" id="modalProfileName">User</div>
            <div style="font-size:12px; color:var(--muted);" id="modalProfileSub">Hindi • Online</div>
          </div>
        </div>

        <div class="profile-stats-grid">
          <div class="profile-stat-card" onclick="switchProfileFollowTab('followers')">
            <div class="profile-stat-num" id="modalFollowersCount">0</div>
            <div class="profile-stat-lbl">Followers</div>
          </div>
          <div class="profile-stat-card" onclick="switchProfileFollowTab('following')">
            <div class="profile-stat-num" id="modalFollowingCount">0</div>
            <div class="profile-stat-lbl">Following</div>
          </div>
          <div class="profile-stat-card" style="cursor:default;">
            <div class="profile-stat-num" style="color:#f472b6;" id="modalLikesCount">0</div>
            <div class="profile-stat-lbl">Likes</div>
          </div>
          <div class="profile-stat-card" style="cursor:default;">
            <div class="profile-stat-num" style="color:#fcd34d;" id="modalGiftsGivenCount">0</div>
            <div class="profile-stat-lbl">Gifts Given</div>
          </div>
        </div>

        <div class="profile-stat-card" style="cursor:default; margin-bottom:8px;">
          <div class="profile-stat-num" style="color:#86efac;" id="modalGiftsReceivedCount">0</div>
          <div class="profile-stat-lbl">Gifts Received</div>
        </div>

        <div id="modalGiftBreakdownGrid" class="gift-breakdown-grid" style="margin-bottom:12px;"></div>

        <div style="display:flex; gap:8px; flex-wrap:wrap;" id="modalProfileActions">
          <button type="button" class="pill-btn" style="padding:10px 12px; border-color:#f472b6; color:#f9a8d4;" id="btnModalLike" onclick="toggleLikeInModal()">👍 Like</button>
          <button type="button" class="pill-btn live-pulse" style="flex:1; padding:10px;" id="btnModalFollow" onclick="toggleFollowInModal()">+ Follow</button>
          <button type="button" class="pill-btn" style="flex:1; padding:10px;" id="btnModalDm" onclick="openDmFromProfileModal()">💬 Chat</button>
          <button type="button" class="pill-btn muted-state" style="padding:10px;" id="btnModalBlock" onclick="blockFromProfileModal()">Block</button>
        </div>
      </div>

      <div class="panel" id="modalFollowListPanel">
        <div class="panel-title">
          <span id="modalFollowListHeading">Followers</span>
          <div style="display:flex; gap:6px;">
            <button type="button" class="filter-chip active" id="btnTabFollowers" onclick="switchProfileFollowTab('followers')">Followers</button>
            <button type="button" class="filter-chip" id="btnTabFollowing" onclick="switchProfileFollowTab('following')">Following</button>
          </div>
        </div>
        <div id="modalFollowListBody"></div>
      </div>
    </div>
  </div>

  <!-- White Direct Message Chat Screen -->
  <div id="personalChatPanel" class="full-dm-overlay hidden">
    <div class="full-dm-header">
      <div style="display:flex; align-items:center; gap:8px; min-width:0;">
        <button type="button" class="pill-btn" style="background:#f1f5f9; color:#0f172a; border-color:#cbd5e1;" onclick="closeDmChat()">←</button>
        <div class="mini-avatar" id="dmPartnerAvatarBox" style="width:36px;height:36px;font-size:14px;" onclick="openUserProfileModal(activeDmPartner?._id)">P</div>
        <div style="min-width:0;">
          <div id="dmPartnerTitle" style="font-size:15px; font-weight:900; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" onclick="openUserProfileModal(activeDmPartner?._id)">User</div>
          <div style="display:flex; gap:6px; align-items:center; margin-top:2px;">
            <span id="dmPartnerSubMeta" style="font-size:10px; color:#16a34a; font-weight:700;">● Online</span>
            <span id="dmFriendBadge" class="friend-badge hidden">🤝 Friend</span>
          </div>
        </div>
      </div>
      <div style="display:flex; gap:6px; flex-shrink:0;">
        <button type="button" class="pill-btn live-pulse" id="dmVoiceCallBtn" onclick="initiatePrivateCall('voice')">📞 Call</button>
        <button type="button" class="pill-btn muted-state" id="dmBlockQuickBtn" onclick="blockCurrentDmPartner()">Block</button>
      </div>
    </div>

    <div class="full-dm-stream" id="dmStream"></div>

    <div class="dm-input-bar">
      <button type="button" class="pill-btn" style="background:#f1f5f9; color:#0f172a; border-color:#cbd5e1;" onclick="triggerImagePicker('dmPhotoPicker')">📷</button>
      <button type="button" class="pill-btn" style="background:#f1f5f9; color:#0f172a; border-color:#cbd5e1;" id="dmVoiceBtn" onclick="toggleDmVoiceNote()">🎙️</button>
      <input type="file" id="dmPhotoPicker" accept="image/*" class="hidden" onchange="sendDmPhoto(event)" />
      <input type="text" id="dmInput" placeholder="Type a message..." onkeydown="if(event.key==='Enter') sendDmMessage()" />
      <button type="button" class="pill-btn live-pulse" id="btnDmSend" onclick="sendDmMessage()">Send</button>
    </div>
  </div>

  <div id="browserApkGatePanel" class="wrap hidden">
    <div class="panel" style="text-align:center; margin-top:24px;">
      <div style="font-size:36px; margin-bottom:10px;">📲</div>
      <div style="font-size:18px; font-weight:900; margin-bottom:8px;">Pankhi APK Required</div>
      <div style="font-size:13px; color:var(--muted); line-height:1.5; margin-bottom:16px;">
        Room links open inside the Pankhi Android app. Download Pankhi-Latest.apk below to continue.
      </div>
      <a class="cta-btn" style="display:block; text-decoration:none; margin-bottom:10px;" href="https://github.com/rajputgirljulijuli-sudo/Pankhi/releases/download/latest-apk/Pankhi-Latest.apk">⬇ Download Pankhi-Latest.apk</a>
      <button type="button" class="pill-btn" onclick="copyApkDownloadLink()">📋 Copy APK Link</button>
    </div>
  </div>

  <div id="fullCallOverlay" class="full-call-overlay hidden">
    <div style="width:100%; max-width:420px;">
      <div id="fullCallModeBadge" style="font-size:12px; font-weight:900; letter-spacing:1px; color:#5eead4; margin-bottom:8px;">
        📞 AGORA LIVE CALL
      </div>
      <div id="fullCallPeerName" style="font-size:24px; font-weight:900; margin-bottom:4px;">User</div>
      <div id="fullCallStatusLabel" style="font-size:14px; font-weight:800; color:#fcd34d;">Ringing...</div>
      <div id="callDiagStatus" style="font-size:11px; color:#5eead4; margin-top:4px;">Agora RTC: Ready</div>
    </div>

    <div id="fullVoiceAvatarStage" style="margin:auto 0;">
      <div class="call-pulse-ring">
        <div class="mini-avatar" id="fullCallAvatarBox" style="width:100%; height:100%; border-radius:28px; font-size:36px;">P</div>
      </div>
      <div id="fullCallTimerText" style="font-size:15px; font-weight:800; color:var(--muted);">Connecting...</div>
    </div>

    <div class="call-controls-bar">
      <button type="button" class="call-circle-btn" id="fullCallMicBtn" onclick="toggleCallMic()">🎤</button>
      <button type="button" class="call-circle-btn end-call" onclick="hangupPrivateCall()">📵</button>
    </div>
  </div>

  <div id="incomingCallModal" class="full-call-overlay hidden" style="z-index:85;">
    <div style="margin-top:24px;">
      <div style="font-size:12px; font-weight:900; letter-spacing:1px; color:#5eead4; margin-bottom:10px;" id="ringCallKindText">INCOMING AUDIO CALL</div>
      <div style="font-size:24px; font-weight:900; margin-bottom:6px;" id="ringCallerName">Caller</div>
      <div style="font-size:14px; font-weight:800; color:#fcd34d;" id="ringSubText">Ringing...</div>
    </div>

    <div style="margin:auto 0;">
      <div class="call-pulse-ring">
        <div class="mini-avatar" style="width:100%; height:100%; border-radius:28px; font-size:36px;" id="ringCallerAvatar">P</div>
      </div>
      <div style="font-size:12px; color:var(--muted);" id="ringTapHint">Tap Accept to connect</div>
    </div>

    <div style="display:flex; gap:28px; justify-content:center; margin-bottom:16px;">
      <button type="button" class="call-circle-btn end-call" onclick="declineIncomingCall()">✕</button>
      <button type="button" class="call-circle-btn" style="width:66px; height:66px; border:none; background:var(--success);" onclick="acceptIncomingCall()">📞</button>
    </div>
  </div>

  <div id="postSignupLangModal" class="ring-modal hidden">
    <div class="ring-card" style="max-width:410px;">
      <div style="font-size:12px; font-weight:900; color:#5eead4; margin-bottom:6px;">🌐 LANGUAGE / भाषा</div>
      <div style="font-size:17px; font-weight:900; margin-bottom:4px;" id="langModalTitle">Choose Your App Language</div>
      <div style="font-size:12px; color:var(--muted); margin-bottom:14px;" id="langModalSub">Default is English. Pick your preferred language:</div>
      <div class="lang-grid" id="postSignupLangGrid"></div>
      <button type="button" class="cta-btn" id="btnLangContinue" onclick="confirmPostSignupLanguage()">Continue</button>
    </div>
  </div>

  <div class="wrap" id="mainAppContainer">
    <div class="header">
      <div class="logo-group">
        <div class="dp-circle" id="headerDpBox" onclick="openUserProfileModal(me?._id)">P</div>
        <div>
          <div class="app-name">Pankhi</div>
          <div class="app-tag" id="userSubline">Live Audio Club</div>
        </div>
      </div>
      <div class="header-right">
        <div class="wallet-chip" id="walletBadge">20 FREE</div>
        <button type="button" class="pill-btn muted-state hidden" id="logoutBtn" onclick="logoutUser()">Logout</button>
      </div>
    </div>

    <div class="panel" id="loginPanel">
      <div class="panel-title">
        <span id="authTitleText">Welcome to Pankhi</span>
      </div>
      <div class="input-group">
        <label class="input-label" id="lblName">Name</label>
        <input type="text" id="inpName" placeholder="Your name" />
      </div>
      <div class="input-group">
        <label class="input-label" id="lblPhone">Mobile & OTP</label>
        <div class="otp-row">
          <input type="tel" id="inpPhone" placeholder="10-digit mobile number" maxlength="13" oninput="onPhoneInputChanged()" />
          <button type="button" class="pill-btn live-pulse" id="btnSendOtp" onclick="sendSignupOtp()">Send OTP</button>
        </div>
        <div id="otpStatusBox" class="otp-status-msg"></div>
      </div>

      <div class="input-group" id="otpVerifyGroup">
        <label class="input-label" id="lblOtpCode">OTP</label>
        <div class="otp-row">
          <input type="tel" id="inpOtp" placeholder="6-digit OTP" maxlength="6" />
          <button type="button" class="pill-btn" id="btnVerifyOtp" onclick="verifySignupOtp()">Verify</button>
        </div>
      </div>

      <div class="input-group">
        <label class="input-label" id="lblPassword">Password</label>
        <input type="password" id="inpPassword" placeholder="At least 4 characters" />
      </div>

      <div class="input-group">
        <label class="input-label" id="lblDp">Profile Photo</label>
        <div class="dp-actions">
          <button type="button" class="pill-btn" id="btnDpCam" onclick="triggerImagePicker('signupDpCamera')">📷 Camera</button>
          <button type="button" class="pill-btn" id="btnDpFile" onclick="triggerImagePicker('signupDpFile')">📁 Gallery</button>
        </div>
        <input type="file" id="signupDpCamera" accept="image/*" capture="user" class="hidden" onchange="handleDpPicked(event, false)" />
        <input type="file" id="signupDpFile" accept="image/*" class="hidden" onchange="handleDpPicked(event, false)" />
      </div>

      <div class="input-group">
        <label class="input-label" id="lblGender">Profile Type</label>
        <div class="gender-grid">
          <button type="button" class="gender-card selected" id="btnMale" onclick="pickGender('male')">Male</button>
          <button type="button" class="gender-card" id="btnFemale" onclick="pickGender('female')">Female (Host)</button>
        </div>
      </div>

      <div class="voice-verify-box hidden" id="femaleVoiceVerifyBox">
        <div style="font-size:13px; font-weight:800; color:#5eead4; margin-bottom:5px;" id="voiceTestTitle">
          🎙️ Voice Check
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
          <button type="button" class="pill-btn" id="runVoiceTestBtn" onclick="runAutoFemaleVoiceTest()">🎤 Start Check</button>
          <span id="voiceTestStatus" style="font-size:12px; font-weight:800; color:#fcd34d;">Pending</span>
        </div>
      </div>

      <button type="button" class="cta-btn" id="btnAuthSubmit" onclick="startSession()">Continue</button>

      <div class="lock-alert hidden" id="deviceLockBox">
        <div id="deviceLockMsg" style="font-weight:800; color:#fca5a5; margin-bottom:8px;"></div>
        <div id="adminContactAction" style="display:flex; gap:8px; flex-wrap:wrap;"></div>
      </div>

      <div class="wa-support-bar">
        <span id="waHelpLabel">Need support?</span>
        <a class="pill-btn live-pulse" id="signupWaLink" target="_blank" href="https://wa.me/919756790689?text=Hello%2C%20I%20need%20help%20on%20Pankhi%20app.">💬 WhatsApp: 9756790689</a>
      </div>
    </div>

    <div id="screenRoom" class="hidden">
      <div id="roomLobbyContainer">
        <div class="panel">
          <div class="panel-title">
            <span id="dashTitle">Pankhi Dashboard</span>
            <span style="font-size:11px; color:var(--muted);" id="audioStateText">Mic Off</span>
          </div>

          <div class="checkin-box" id="dailyCheckinBox">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <div>
                <div style="font-size:13px; font-weight:900; color:#fcd34d;">📅 7-Day Daily Check-In</div>
                <div style="font-size:11px; color:var(--muted);" id="checkinSubStatus">Miss a day = resets to Day 1 (10c)</div>
              </div>
              <span class="friend-badge" id="checkinStreakBadge">Day 1/7</span>
            </div>
            <div class="checkin-grid" id="checkinDaysGrid"></div>
            <button type="button" class="cta-btn" style="padding:10px; font-size:13px;" id="btnClaimCheckin" onclick="claimDailyCheckin()">
              🎁 Claim Today's Coins
            </button>
          </div>

          <div class="hub-grid">
            <button type="button" class="hub-card" id="hubVoiceBtn" onclick="selectHubMode('voice')">
              <span style="font-size:20px;">🎙️</span>
              <span style="font-size:12px; font-weight:900;" id="modeVoiceTitle">Voice Rooms</span>
              <span style="font-size:10px; color:#86efac;" id="modeVoiceSub">Friend • Love • Breakup</span>
            </button>

            <button type="button" class="hub-card" id="hubRjBtn" onclick="selectHubMode('rj')">
              <span style="font-size:20px;">🎧</span>
              <span style="font-size:12px; font-weight:900;" id="modeRjTitle">RJ Room</span>
              <span style="font-size:10px; color:#5eead4;" id="modeRjSub">RJ & Requests</span>
            </button>

            <button type="button" class="hub-card coming-soon" id="hubVideoBtn" onclick="selectHubMode('video')">
              <span style="font-size:20px;">📹</span>
              <span style="font-size:12px; font-weight:900;" id="modeVideoTitle">Video Call</span>
              <span class="soon-tag" id="soonTagVideo">Coming Soon</span>
            </button>

            <button type="button" class="hub-card coming-soon" id="hubGamingBtn" onclick="selectHubMode('gaming')">
              <span style="font-size:20px;">🎮</span>
              <span style="font-size:12px; font-weight:900;" id="modeGamingTitle">Gaming</span>
              <span class="soon-tag" id="soonTagGaming">Coming Soon</span>
            </button>
          </div>

          <div id="comingSoonBox" class="lock-alert hidden" style="border-color:rgba(245,158,11,0.5); background:rgba(245,158,11,0.12); margin-bottom:12px;">
            <div id="comingSoonTitle" style="font-weight:900; color:#fcd34d; font-size:14px;">Coming Soon</div>
            <div id="comingSoonDesc" style="color:var(--muted); font-size:12px; margin-top:4px;">Coming soon in a future update.</div>
          </div>

          <div id="voiceRoomsSection" class="hidden">
            <div class="panel-title" style="font-size:14px; margin-bottom:8px;">
              <span id="roomsListHeading">Available Rooms</span>
              <span style="font-size:11px; color:#5eead4;" id="activeRoomsCount">0 Rooms</span>
            </div>

            <div class="filter-chips" id="roomTypeFilterChips">
              <button type="button" class="filter-chip active" id="rtChipAll" onclick="setRoomCategoryFilter('all')">All</button>
              <button type="button" class="filter-chip" id="rtChipFriend" onclick="setRoomCategoryFilter('friend_making')">🤝 Friend Making</button>
              <button type="button" class="filter-chip" id="rtChipLove" onclick="setRoomCategoryFilter('love')">❤️ Love</button>
              <button type="button" class="filter-chip" id="rtChipBreakup" onclick="setRoomCategoryFilter('breakup')">💔 Break-up</button>
            </div>

            <div class="live-rooms-list" id="liveRoomsList"></div>

            <div id="createRoomBox" class="hidden" style="margin-top:8px; display:flex; gap:6px; flex-wrap:wrap;">
              <select id="newRoomTypeSel" style="width:auto; min-width:130px; padding:10px 11px; font-size:12px;">
                <option value="friend_making">🤝 Friend Making</option>
                <option value="love">❤️ Love Room</option>
                <option value="breakup">💔 Break-up Room</option>
                <option value="rj">🎧 RJ Room</option>
              </select>
              <input type="text" id="newRoomTitleInp" placeholder="New room name..." style="flex:1; min-width:140px; padding:10px 12px; font-size:13px;" />
              <button type="button" class="pill-btn live-pulse" id="btnCreateRoom" onclick="createOwnRoom()">+ Room</button>
            </div>
          </div>
        </div>
      </div>

      <div class="panel hidden" id="activeRoomStagePanel">
        <div class="panel-title" style="margin-bottom:6px;">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span id="roomHeading">Voice Room</span>
            <span class="friend-badge" id="roomCategoryBadge">🤝 Friend Making</span>
          </div>
          <div style="display:flex; gap:6px; align-items:center;">
            <button type="button" class="pill-btn" id="btnRoomLink" onclick="shareCurrentRoomLink()">🔗 Link</button>
            <button type="button" class="pill-btn muted-state" id="btnRoomExit" onclick="exitCurrentRoom()">Exit</button>
          </div>
        </div>

        <div id="roomLiveGiftBanner" class="room-gift-banner hidden"></div>

        <div class="stage-box" id="roomStageBox">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:10px; color:#fcd34d; font-weight:800;" id="hostStageLabel">HOST SEATS</span>
            <span style="font-size:10px; color:var(--muted);" id="hostSeatCount">0/2 Host</span>
          </div>

          <div class="host-2-grid" id="hostSeatsGrid"></div>

          <div id="seatedMicControls" class="hidden" style="margin-top:6px; display:flex; gap:6px; justify-content:center; flex-wrap:wrap;">
            <button type="button" class="pill-btn" id="micBtn" onclick="toggleSelfMic()">🎤 Mic On</button>
            <button type="button" class="pill-btn hidden" id="btnToggleMusicDrawer" onclick="toggleMusicDrawer()">🎵 Music</button>
          </div>
        </div>

        <div class="music-player-box" id="roomMusicBox">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-bottom:4px; flex-wrap:wrap;">
            <div style="min-width:0; flex:1;">
              <div style="font-size:11px; font-weight:900; color:#5eead4;">🎵 Music</div>
              <div style="font-size:10px; color:var(--ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" id="musicNowPlayingText">No track selected</div>
            </div>
            <div id="hostMusicButtonsGroup" class="hidden" style="display:flex; gap:4px; align-items:center;">
              <button type="button" class="pill-btn live-pulse" id="btnMusicPlayPause" onclick="toggleRoomMusicPlay()">▶ Play</button>
              <button type="button" class="pill-btn" id="btnMusicNext" onclick="nextRoomMusic()">⏭</button>
            </div>
          </div>

          <div style="display:flex; align-items:center; justify-content:space-between; font-size:9px; color:#5eead4; font-weight:800; margin-bottom:4px;">
            <span id="musicTimeReadout">00:00 / 00:00</span>
            <span id="musicAudioStatus" style="color:var(--muted);">Ready</span>
          </div>

          <div style="display:flex; align-items:center; gap:6px; font-size:10px; color:var(--muted);">
            <span>🔊</span>
            <input type="range" id="musicVolumeSlider" min="0" max="100" value="65" oninput="setMusicVolume(this.value)" style="flex:1; padding:0; height:5px; background:rgba(255,255,255,0.15);" />
            <span id="musicVolValue">65%</span>
          </div>

          <div id="musicSearchControls" class="hidden" style="margin-top:6px;">
            <div style="display:flex; gap:6px; margin-bottom:6px;">
              <input type="text" id="musicSearchInp" placeholder="Search song or artist..." oninput="searchMusicCatalogClient()" style="padding:7px 10px; font-size:11px;" />
            </div>
            <div id="musicSearchResultsBox" style="max-height:125px; overflow-y:auto;"></div>
          </div>
        </div>

        <div id="rjSeatRequestsPanel" class="hidden" style="margin-bottom:8px; padding:8px 10px; border-radius:13px; border:1px solid var(--border); background:rgba(20,184,166,0.06);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span style="font-size:11px; font-weight:900; color:#5eead4;" id="rjReqHeading">🎧 RJ Seat Requests</span>
            <button type="button" class="pill-btn live-pulse" id="btnRequestRjSeat" onclick="requestSeatInRjRoom()">✋ Request</button>
          </div>
          <div id="rjRequestsListBox"></div>
        </div>

        <div class="panel-title" style="font-size:12px; margin-bottom:5px;">
          <span id="seatsLabel">Member Seats</span>
          <span style="font-size:10px; color:#5eead4;" id="seatCountText">0/6 Seated</span>
        </div>
        <div class="seats-6" id="seatsGrid"></div>

        <div class="recipient-bar">
          <span style="font-size:10px; font-weight:800; color:#fcd34d;" id="giftTargetLabel">🎯 किसको भेजें:</span>
          <select id="giftRecipientSelect" onchange="selectedGiftTargetId = this.value">
            <option value="">-- Receiver चुनें --</option>
          </select>
        </div>

        <div style="font-size:10px; font-weight:800; color:#fcd34d; margin-bottom:4px;" id="giftTitleLabel">
          🎁 Send Gift / Throw
        </div>
        <div class="gifts-grid">
          <button type="button" class="gift-btn chappal-btn" onclick="sendGiftToHost('chappal')"><span>🩴</span><span>Chappal</span><span>5c</span></button>
          <button type="button" class="gift-btn chappal-btn" onclick="sendGiftToHost('anda')"><span>🥚</span><span>Anda</span><span>5c</span></button>
          <button type="button" class="gift-btn chappal-btn" onclick="sendGiftToHost('tamatar')"><span>🍅</span><span>Tamatar</span><span>5c</span></button>
          <button type="button" class="gift-btn chappal-btn" onclick="sendGiftToHost('potty')"><span>💩</span><span>Potty</span><span>10c</span></button>
          <button type="button" class="gift-btn" onclick="sendGiftToHost('gulab')"><span>🌹</span><span>Gulab</span><span>10c</span></button>
          <button type="button" class="gift-btn" onclick="sendGiftToHost('chocolate')"><span>🍫</span><span>Choco</span><span>20c</span></button>
          <button type="button" class="gift-btn" onclick="sendGiftToHost('dil')"><span>💖</span><span>Dil</span><span>50c</span></button>
          <button type="button" class="gift-btn" onclick="sendGiftToHost('ring')"><span>💍</span><span>Ring</span><span>100c</span></button>
        </div>

        <div class="reaction-bar">
          <button type="button" class="emoji-btn" onclick="sendReaction('❤️')">❤️</button>
          <button type="button" class="emoji-btn" onclick="sendReaction('🔥')">🔥</button>
          <button type="button" class="emoji-btn" onclick="sendReaction('🌹')">🌹</button>
          <button type="button" class="emoji-btn" onclick="sendReaction('😂')">😂</button>
          <button type="button" class="emoji-btn" onclick="sendReaction('✨')">✨</button>
        </div>

        <div class="chat-stream" id="chatStream"></div>

        <div id="roomSeatLockNotice" class="seat-lock-banner">
          🔒 Joining seat...
        </div>
        <div class="chat-form hidden" id="roomChatFormBox">
          <input type="text" id="chatInput" placeholder="Write in room..." style="padding:8px 11px; font-size:12px;" onkeydown="if(event.key==='Enter') sendChat()" />
          <button type="button" class="pill-btn" id="btnRoomSend" onclick="sendChat()">Send</button>
        </div>
      </div>
    </div>

    <div id="screenPeople" class="hidden">
      <div class="panel" id="chatInboxView">
        <div class="panel-title">
          <span style="font-size:18px; font-weight:900;" id="chatsHeading">Online & Chats</span>
          <span style="font-size:11px; color:#86efac; font-weight:800;" id="onlineBadgeText">● Online</span>
        </div>

        <div style="font-size:11px; color:var(--muted); margin-bottom:10px;" id="chatHintBanner">
          Tap any user's DP to view profile. 4 messages each way = Friends!
        </div>

        <div class="filter-chips">
          <button type="button" class="filter-chip active" id="chipAll" onclick="setChatFilter('all')">All</button>
          <button type="button" class="filter-chip" id="chipFriends" onclick="setChatFilter('friends')">Friends</button>
          <button type="button" class="filter-chip" id="chipOnline" onclick="setChatFilter('online')">Online</button>
        </div>

        <div id="chatInboxListBox"></div>
      </div>

      <div class="panel">
        <div class="panel-title">
          <span id="blockedHeading">Blocked Users</span>
          <span style="font-size:11px; color:#fca5a5;" id="blockedCountBadge">0</span>
        </div>
        <div id="blockedListBox"></div>
      </div>
    </div>

    <div id="screenWallet" class="hidden">
      <div class="panel">
        <div class="panel-title">
          <span id="refHeading">Refer & Download</span>
          <span style="font-size:11px; color:#fcd34d;" id="referralRewardLabel">50 Coins</span>
        </div>
        <div style="font-size:12px; color:var(--muted); margin-bottom:6px;" id="referralRuleText">
          Share the app link below to invite friends.
        </div>
        <div style="font-size:12px; font-weight:800; color:#5eead4; margin-bottom:8px;">
          <span id="refCountLabel">Total Referrals</span>: <span id="referredCountDisplay">0</span>
        </div>
        <div style="display:flex; gap:6px; align-items:center;">
          <input type="text" id="myReferralLinkField" readonly value="https://github.com/rajputgirljulijuli-sudo/Pankhi/releases/download/latest-apk/Pankhi-Latest.apk" />
          <button type="button" class="pill-btn live-pulse" id="btnCopyApkRef" onclick="copyApkDownloadLink()">📋 Copy</button>
        </div>
      </div>

      <div class="panel hidden" id="maleDepositPanel">
        <div class="panel-title">
          <span id="depositHeading">Buy Coins (Deposit)</span>
          <span style="font-size:11px; color:#fcd34d;">From ₹50</span>
        </div>

        <div class="upi-copy-box">
          <div>
            <div style="font-size:10px; color:#5eead4; font-weight:800;" id="adminUpiLabel">UPI ID #1</div>
            <div id="displayAdminUpiText" style="font-size:13px; font-weight:900; color:#fff;">Not set</div>
          </div>
          <button type="button" class="pill-btn live-pulse" id="btnCopyUpi" onclick="copyAdminUpi(1)">📋 Copy UPI 1</button>
        </div>

        <div class="upi-copy-box hidden" id="upi2DisplayRow">
          <div>
            <div style="font-size:10px; color:#5eead4; font-weight:800;">UPI ID #2</div>
            <div id="displayAdminUpi2Text" style="font-size:13px; font-weight:900; color:#fff;">Not set</div>
          </div>
          <button type="button" class="pill-btn live-pulse" onclick="copyAdminUpi(2)">📋 Copy UPI 2</button>
        </div>

        <div id="qrDisplayGrid" class="qr-grid-2 hidden"></div>

        <div id="packsListBox"></div>

        <div class="input-group" style="margin-top:10px;">
          <label class="input-label" id="utrLabel">Enter UTR / Transaction ID after payment</label>
          <input type="text" id="utrInputField" placeholder="12-digit UTR number" />
        </div>
        <button type="button" class="cta-btn" id="btnSubmitUtr" onclick="submitUtrRecharge()">Submit UTR Request</button>

        <div style="margin-top:14px;">
          <div style="font-size:13px; font-weight:800; margin-bottom:8px;" id="myUtrHistoryTitle">My UTR Requests</div>
          <div id="maleRechargeHistoryBox"></div>
        </div>
      </div>

      <div class="panel hidden" id="femaleWithdrawPanel">
        <div class="panel-title">
          <span id="hostEarnHeading">Host Earnings & Withdrawal</span>
          <span style="font-size:11px; color:#86efac;">2 Coins = ₹1</span>
        </div>
        <div style="font-size:14px; margin-bottom:12px;">
          <span id="earnedCoinsLbl">Earned Coins</span>: <strong id="femaleEarnedCoinsText" style="color:#fcd34d; font-size:17px;">0</strong>
          (<span id="femaleEarnedRupeesText" style="color:#86efac; font-weight:800;">₹0</span>)
        </div>
        <div class="input-group">
          <label class="input-label" id="yourUpiLbl">Your UPI ID</label>
          <input type="text" id="upiField" placeholder="yourname@upi" />
        </div>
        <button type="button" class="pill-btn" id="btnSaveUpi" style="margin-bottom:14px;" onclick="saveHostUpi()">Save UPI</button>

        <div class="input-group">
          <label class="input-label" id="withdrawLbl">Coins to Withdraw (Min 100 Coins = ₹50)</label>
          <input type="number" id="withdrawCoinsInp" placeholder="100" />
        </div>
        <button type="button" class="cta-btn" id="btnWithdrawReq" onclick="requestFemaleWithdraw()">Send Withdrawal Request</button>

        <div style="margin-top:14px;">
          <div style="font-size:13px; font-weight:800; margin-bottom:8px;" id="wdHistoryLbl">Withdrawal History</div>
          <div id="femaleWithdrawHistoryBox"></div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-title">
          <span id="waSupportTitle">WhatsApp Support</span>
          <span style="font-size:11px; color:#86efac;">24x7</span>
        </div>
        <a class="cta-btn" style="display:block; text-align:center; text-decoration:none;" id="insideWaLink" target="_blank" href="https://wa.me/919756790689?text=Hello%2C%20I%20need%20help%20on%20Pankhi%20app.">💬 WhatsApp: 9756790689</a>
      </div>
    </div>

    <div id="screenProfile" class="hidden">
      <div class="panel">
        <div class="panel-title">
          <span id="profileHeading">My Profile</span>
          <span style="font-size:11px; color:#5eead4;" id="profileRoleBadge">User</span>
        </div>
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:12px;">
          <div class="dp-circle" style="width:58px;height:58px;font-size:22px;" id="profilePageDp" onclick="openUserProfileModal(me?._id)">P</div>
          <div>
            <div style="font-size:16px; font-weight:900;" id="profilePageName">User</div>
            <div style="font-size:12px; color:var(--muted);" id="profilePagePhone"></div>
          </div>
        </div>
        <div class="dp-actions" style="margin-bottom:12px;">
          <button type="button" class="pill-btn" id="btnProfCam" onclick="triggerImagePicker('profileDpCamera')">📷 Camera DP</button>
          <button type="button" class="pill-btn" id="btnProfFile" onclick="triggerImagePicker('profileDpFile')">📁 File DP</button>
        </div>
        <input type="file" id="profileDpCamera" accept="image/*" capture="user" class="hidden" onchange="handleDpPicked(event, true)" />
        <input type="file" id="profileDpFile" accept="image/*" class="hidden" onchange="handleDpPicked(event, true)" />

        <div style="display:flex; gap:14px; font-size:13px; font-weight:800; flex-wrap:wrap;">
          <span onclick="openUserProfileModal(me?._id)" style="cursor:pointer;"><span id="lblFriendsCount">Friends</span>: <strong style="color:#5eead4;" id="profileFriendsCount">0</strong></span>
          <span onclick="openUserProfileModal(me?._id)" style="cursor:pointer;"><span id="lblFollowersCount">Followers</span>: <strong style="color:#86efac;" id="profileFollowersCount">0</strong></span>
          <span>Gifts: <strong style="color:#fcd34d;" id="profileGiftsStats">0 / 0</strong></span>
        </div>

        <div class="gift-breakdown-grid" id="myProfileGiftBreakdownGrid"></div>
      </div>

      <div class="panel">
        <div class="panel-title">
          <span id="langChangeHeading">App Language</span>
          <span style="font-size:11px; color:#5eead4;" id="currentLangBadge">English</span>
        </div>
        <div class="lang-grid" id="profileLangGrid"></div>
      </div>

      <div class="panel">
        <div class="panel-title"><span id="friendsHeading">Friends (4+ Messages Each)</span></div>
        <div id="profileFriendsList"></div>
      </div>
    </div>

    <div id="screenAdmin" class="hidden">
      <div class="panel">
        <div class="panel-title">
          <span>Control Panel</span>
          <span style="font-size:11px; color:#fcd34d;">Protected Access</span>
        </div>
        <div class="input-group">
          <label class="input-label">Access Password / PIN</label>
          <input type="password" id="adminPinInp" placeholder="Password / PIN डालें" />
        </div>
        <button type="button" class="pill-btn live-pulse" onclick="loginAdminPanel()">Open Panel</button>
      </div>

      <div class="panel hidden" id="adminControlsBox">
        <div class="panel-title">
          <span>System Savings & Mode</span>
          <span style="font-size:11px; color:#fcd34d;" id="systemSavingsBadge">Savings: 0 Coins</span>
        </div>

        <div class="input-group">
          <label class="input-label">App Economy Mode</label>
          <select id="adminFreeModeSel">
            <option value="false">Charge Mode ON</option>
            <option value="true">Free Mode ON</option>
          </select>
        </div>

        <div class="input-group">
          <label class="input-label">WhatsApp Support Number</label>
          <input type="text" id="adminWaInp" value="919756790689" />
        </div>

        <div class="input-group">
          <label class="input-label">UPI ID #1</label>
          <input type="text" id="adminUpiInp" placeholder="first-upi@okaxis" />
        </div>

        <div class="input-group">
          <label class="input-label">QR Code #1 (Upload Image)</label>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="pill-btn live-pulse" onclick="triggerImagePicker('adminQr1File')">📷 Upload QR #1</button>
            <button type="button" class="pill-btn muted-state" onclick="clearAdminQr(1)">Remove QR #1</button>
          </div>
          <input type="file" id="adminQr1File" accept="image/*" class="hidden" onchange="handleAdminQrPicked(event, 1)" />
          <div id="adminQr1PreviewBox" class="qr-preview-box hidden"></div>
        </div>

        <div class="input-group">
          <label class="input-label">UPI ID #2</label>
          <input type="text" id="adminUpi2Inp" placeholder="second-upi@ybl" />
        </div>

        <div class="input-group">
          <label class="input-label">QR Code #2 (Upload Image)</label>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="pill-btn live-pulse" onclick="triggerImagePicker('adminQr2File')">📷 Upload QR #2</button>
            <button type="button" class="pill-btn muted-state" onclick="clearAdminQr(2)">Remove QR #2</button>
          </div>
          <input type="file" id="adminQr2File" accept="image/*" class="hidden" onchange="handleAdminQrPicked(event, 2)" />
          <div id="adminQr2PreviewBox" class="qr-preview-box hidden"></div>
        </div>

        <div class="input-group">
          <label class="input-label">Payee Name</label>
          <input type="text" id="adminPayeeInp" placeholder="Pankhi Official" />
        </div>

        <div class="input-group">
          <label class="input-label">Payment Note</label>
          <input type="text" id="adminNoteInp" placeholder="Pankhi Coins Recharge" />
        </div>

        <button type="button" class="cta-btn" onclick="saveAdminSettings()">सेटिंग्स व QR सेव करें</button>

        <div style="margin-top:18px; padding-top:14px; border-top:1px solid var(--border);">
          <div class="panel-title" style="font-size:14px;">
            <span>Change Panel Password / PIN</span>
            <span style="font-size:11px; color:#5eead4;">Security</span>
          </div>
          <div class="input-group">
            <label class="input-label">Current Password / PIN</label>
            <input type="password" id="oldAdminPinInp" placeholder="पुराना पासवर्ड" />
          </div>
          <div class="input-group">
            <label class="input-label">New Password / PIN (Min 4 chars)</label>
            <input type="password" id="newAdminPinInp" placeholder="नया पासवर्ड" />
          </div>
          <button type="button" class="pill-btn live-pulse" onclick="changeAdminPassword()">Update Password</button>
        </div>

        <div style="margin-top:16px;">
          <div class="panel-title" style="font-size:14px;">
            <span>UTR Deposit Requests</span>
            <span style="font-size:11px; color:#fcd34d;" id="adminRechargeCount">0</span>
          </div>
          <div id="adminRechargesList"></div>
        </div>

        <div style="margin-top:16px;">
          <div class="panel-title" style="font-size:14px;">
            <span>Female Withdrawal Requests</span>
            <span style="font-size:11px; color:#86efac;" id="adminWdCount">0</span>
          </div>
          <div id="adminWithdrawalsList"></div>
        </div>

        <div style="margin-top:16px;">
          <div class="panel-title" style="font-size:14px;">
            <span>SMS Gateway Logs</span>
            <span style="font-size:11px; color:#5eead4;" id="adminSmsLogCount">0</span>
          </div>
          <div id="adminSmsLogsList"></div>
        </div>

        <div style="margin-top:16px;">
          <div class="panel-title" style="font-size:14px;">
            <span>Users, RJ Role & Device Locks</span>
            <div style="display:flex; gap:6px; align-items:center;">
              <button type="button" class="pill-btn" onclick="resetAllOffline()">All Offline</button>
              <span style="font-size:11px; color:#5eead4;" id="adminUserCount">0</span>
            </div>
          </div>
          <div id="adminUsersList"></div>
        </div>
      </div>
    </div>
  </div>

  <div class="dock" id="dockBar" style="display:none;">
    <button type="button" class="dock-btn active" id="dockRoom" onclick="openScreen('room')"><span>🏠</span><span id="navHome">Home</span></button>
    <button type="button" class="dock-btn" id="dockPeople" onclick="openScreen('people')"><span>💬</span><span id="navChats">Chats</span></button>
    <button type="button" class="dock-btn" id="dockWallet" onclick="openScreen('wallet')"><span>💰</span><span id="navWallet">Wallet</span></button>
    <button type="button" class="dock-btn" id="dockProfile" onclick="openScreen('profile')"><span>👤</span><span id="navProfile">Profile</span></button>
  </div>

  <script>
    const DIRECT_APK_URL = 'https://github.com/rajputgirljulijuli-sudo/Pankhi/releases/download/latest-apk/Pankhi-Latest.apk';
    const CLIENT_VERSION_KEY = 'pankhi_client_ver';
    const DEFAULT_REF_ID = '6b190e70512bdef8cfe3e0d1';
    const DEFAULT_AGORA_APP_ID = '8e5d2860668e4342a4fa1ed48a483df9';
    const SECRET_CTRL_SLUG = 'maka-bhosda';
    const SECRET_CTRL_API = '/api/' + SECRET_CTRL_SLUG;

    const ROOM_CATEGORY_META = {
      friend_making: { label: '🤝 Friend Making', short: 'Friend Making' },
      love: { label: '❤️ Love', short: 'Love' },
      breakup: { label: '💔 Break-up', short: 'Break-up' },
      rj: { label: '🎧 RJ Room', short: 'RJ Room' }
    };

    const GIFT_DISPLAY_ITEMS = [
      { id: 'chappal', emoji: '🩴', label: 'Chappal', coins: 5 },
      { id: 'anda', emoji: '🥚', label: 'Anda', coins: 5 },
      { id: 'tamatar', emoji: '🍅', label: 'Tamatar', coins: 5 },
      { id: 'potty', emoji: '💩', label: 'Potty', coins: 10 },
      { id: 'gulab', emoji: '🌹', label: 'Gulab', coins: 10 },
      { id: 'chocolate', emoji: '🍫', label: 'Choco', coins: 20 },
      { id: 'dil', emoji: '💖', label: 'Dil', coins: 50 },
      { id: 'ring', emoji: '💍', label: 'Ring', coins: 100 }
    ];

    const WEEKLY_CHECKIN_REWARDS = [10, 20, 30, 40, 50, 60, 70];

    function getRoomTypeMeta(type) {
      const key = type === 'voice' ? 'friend_making' : (type || 'friend_making');
      return ROOM_CATEGORY_META[key] || ROOM_CATEGORY_META.friend_making;
    }

    const urlParams = new URLSearchParams(window.location.search);
    const isSecretAdminUrl =
      urlParams.has(SECRET_CTRL_SLUG) ||
      window.location.pathname.includes('/' + SECRET_CTRL_SLUG);
    const incomingRoomParam = urlParams.get('room') || '';
    const incomingRefParam = urlParams.get('ref') || '';

    const uaStr = String(navigator.userAgent || '');
    const isAndroidWebView = /;\s*wv\b|Version\/[\d.]+.*Chrome\/[\d.]+.*Mobile/i.test(uaStr) || window.__PANKHI_NATIVE__ === true;
    const isNormalMobileBrowser = /Android|iPhone|iPad|iPod/i.test(uaStr) && !isAndroidWebView;

    if (incomingRoomParam && isNormalMobileBrowser && !isSecretAdminUrl) {
      document.getElementById('mainAppContainer').classList.add('hidden');
      document.getElementById('browserApkGatePanel').classList.remove('hidden');
    }

    if (incomingRefParam) {
      localStorage.setItem('pankhi_ref_by', incomingRefParam);
    } else if (!localStorage.getItem('pankhi_ref_by')) {
      localStorage.setItem('pankhi_ref_by', DEFAULT_REF_ID);
    }
    const activeReferrerId = incomingRefParam || localStorage.getItem('pankhi_ref_by') || DEFAULT_REF_ID;

    async function checkAndApplyAutoUpdate(serverVersion) {
      if (!serverVersion) return;
      const savedVer = localStorage.getItem(CLIENT_VERSION_KEY);
      if (!savedVer) {
        localStorage.setItem(CLIENT_VERSION_KEY, serverVersion);
        return;
      }
      if (savedVer !== serverVersion) {
        localStorage.setItem(CLIENT_VERSION_KEY, serverVersion);
        if ('caches' in window) {
          try {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          } catch (_) {}
        }
        window.location.replace(window.location.pathname + window.location.search);
      }
    }

    const SUPPORTED_LANGUAGES = [
      { code: 'en', label: 'English' },
      { code: 'hi', label: 'हिन्दी (Hindi)' },
      { code: 'bho', label: 'भोजपुरी (Bhojpuri)' },
      { code: 'hinglish', label: 'Hinglish' },
      { code: 'mr', label: 'मराठी (Marathi)' },
      { code: 'ta', label: 'தமிழ் (Tamil)' },
      { code: 'te', label: 'తెలుగు (Telugu)' },
      { code: 'bn', label: 'বাংলা (Bengali)' },
      { code: 'gu', label: 'ગુજરાતી (Gujarati)' },
      { code: 'kn', label: 'ಕನ್ನಡ (Kannada)' },
      { code: 'ml', label: 'മലയാളം (Malayalam)' },
      { code: 'pa', label: 'ਪੰਜਾਬੀ (Punjabi)' }
    ];

    const UI_STRINGS = {
      en: {
        authTitle: 'Welcome to Pankhi',
        lblName: 'Name',
        lblPhone: 'Mobile & OTP',
        lblPassword: 'Password',
        lblDp: 'Profile Photo',
        btnMale: 'Male',
        btnFemale: 'Female (Host)',
        btnAuthSubmit: 'Continue',
        waHelp: 'Need support?',
        dashTitle: 'Pankhi Dashboard',
        voiceChat: 'Voice Rooms',
        rjRoom: 'RJ Room',
        videoCall: 'Video Call',
        gaming: 'Gaming',
        availableRooms: 'Available Rooms',
        noRoomsWaitMsg: 'All rooms are full or no room is live right now. Please wait for a new room or for a user to exit.',
        seatLockNotice: '🔒 Joining seat...',
        chatsHeading: 'Online & Chats',
        chatHintBanner: "Tap any user's DP to view profile. 4 messages each way = Friends!",
        chipAll: 'All',
        chipFriends: 'Friends',
        chipOnline: 'Online',
        blockedHeading: 'Blocked Users',
        navHome: 'Home',
        navChats: 'Chats',
        navWallet: 'Wallet',
        navProfile: 'Profile',
        profileHeading: 'My Profile',
        langHeading: 'App Language',
        friendsHeading: 'Friends (4+ Messages Each)',
        refHeading: 'Refer & Download',
        depositHeading: 'Buy Coins (Deposit)',
        waSupportTitle: 'WhatsApp Support',
        femaleOnlySeatToast: 'Female users can sit only on Host Seats.',
        maleNoRoomToast: 'All rooms are full or no room is live right now. Please wait for a new room or for a user to exit.'
      },
      hi: {
        authTitle: 'Pankhi में स्वागत है',
        lblName: 'नाम',
        lblPhone: 'मोबाइल व OTP',
        lblPassword: 'पासवर्ड',
        lblDp: 'प्रोफ़ाइल फ़ोटो',
        btnMale: 'लड़का',
        btnFemale: 'लड़की (Host)',
        btnAuthSubmit: 'आगे बढ़ें',
        waHelp: 'मदद चाहिए?',
        dashTitle: 'Pankhi डैशबोर्ड',
        voiceChat: 'Voice Rooms',
        rjRoom: 'RJ Room',
        videoCall: 'Video Call',
        gaming: 'Gaming',
        availableRooms: 'उपलब्ध रूम्स',
        noRoomsWaitMsg: 'सभी रूम फुल हैं या अभी कोई रूम उपलब्ध नहीं है। नए रूम या किसी यूज़र के एग्ज़िट होने का इंतज़ार करें।',
        seatLockNotice: '🔒 सीट जुड़ रही है...',
        chatsHeading: 'ऑनलाइन यूज़र्स व चैट',
        chatHintBanner: 'किसी भी यूज़र की DP पर क्लिक करके प्रोफ़ाइल देखें। 4–4 मैसेज होने पर Friend बनेंगे!',
        chipAll: 'सभी',
        chipFriends: 'Friends',
        chipOnline: 'Online',
        blockedHeading: 'ब्लॉक किए गए यूज़र्स',
        navHome: 'Home',
        navChats: 'Chats',
        navWallet: 'Wallet',
        navProfile: 'Profile',
        profileHeading: 'मेरी प्रोफ़ाइल',
        langHeading: 'ऐप की भाषा बदलें',
        friendsHeading: 'Friends (4–4 मैसेज पूरे)',
        refHeading: 'रेफ़र और डाउनलोड',
        depositHeading: 'कॉइन्स खरीदें (Deposit)',
        waSupportTitle: 'WhatsApp सहायता',
        femaleOnlySeatToast: 'लड़कियाँ केवल Host Seat पर बैठ सकती हैं।',
        maleNoRoomToast: 'सभी रूम फुल हैं या अभी कोई रूम उपलब्ध नहीं है। नए रूम या किसी यूज़र के एग्ज़िट होने का इंतज़ार करें।'
      },
      bho: {
        authTitle: 'Pankhi में स्वागत बा',
        lblName: 'नाम',
        lblPhone: 'मोबाइल आ OTP',
        lblPassword: 'पासवर्ड',
        lblDp: 'प्रोफ़ाइल फ़ोटो',
        btnMale: 'लइका',
        btnFemale: 'लइकी (Host)',
        btnAuthSubmit: 'आगे बढ़ीं',
        waHelp: 'मदद चाहीं?',
        dashTitle: 'Pankhi डैशबोर्ड',
        voiceChat: 'Voice Rooms',
        rjRoom: 'RJ Room',
        videoCall: 'Video Call',
        gaming: 'Gaming',
        availableRooms: 'उपलब्ध रूम',
        noRoomsWaitMsg: 'सभे रूम फुल बा या अभी कवनो रूम उपलब्ध नइखे। नया रूम या केहू के निकले के इंतज़ार करीं।',
        seatLockNotice: '🔒 सीट जुड़त बा...',
        chatsHeading: 'ऑनलाइन लोग आ चैट',
        chatHintBanner: 'कवनो यूज़र के DP पर क्लिक करीं, प्रोफ़ाइल खुली। 4–4 मैसेज पर Friend बनीं!',
        chipAll: 'सभे',
        chipFriends: 'Friends',
        chipOnline: 'Online',
        blockedHeading: 'ब्लॉक कइल लोग',
        navHome: 'Home',
        navChats: 'Chats',
        navWallet: 'Wallet',
        navProfile: 'Profile',
        profileHeading: 'हमार प्रोफ़ाइल',
        langHeading: 'भाषा बदलीं',
        friendsHeading: 'Friends (4–4 मैसेज)',
        refHeading: 'रेफ़र आ डाउनलोड',
        depositHeading: 'कॉइन्स लीं',
        waSupportTitle: 'WhatsApp मदद',
        femaleOnlySeatToast: 'लइकी खाली Host Seat पर बइठ सकेली।',
        maleNoRoomToast: 'सभे रूम फुल बा या अभी कवनो रूम उपलब्ध नइखे। नया रूम या केहू के निकले के इंतज़ार करीं।'
      },
      hinglish: {
        authTitle: 'Welcome to Pankhi',
        lblName: 'Naam',
        lblPhone: 'Mobile & OTP',
        lblPassword: 'Password',
        lblDp: 'Profile Photo',
        btnMale: 'Male',
        btnFemale: 'Female (Host)',
        btnAuthSubmit: 'Continue',
        waHelp: 'Help chahiye?',
        dashTitle: 'Pankhi Dashboard',
        voiceChat: 'Voice Rooms',
        rjRoom: 'RJ Room',
        videoCall: 'Video Call',
        gaming: 'Gaming',
        availableRooms: 'Available Rooms',
        noRoomsWaitMsg: 'Sabhi room full hain ya abhi koi room available nahi hai. Naye room ya kisi user ke exit hone ka wait karein.',
        seatLockNotice: '🔒 Seat mil rahi hai...',
        chatsHeading: 'Online & Chats',
        chatHintBanner: 'Kisi bhi user ki DP par click karke profile dekhein. 4–4 messages = Friends!',
        chipAll: 'All',
        chipFriends: 'Friends',
        chipOnline: 'Online',
        blockedHeading: 'Blocked Users',
        navHome: 'Home',
        navChats: 'Chats',
        navWallet: 'Wallet',
        navProfile: 'Profile',
        profileHeading: 'Meri Profile',
        langHeading: 'App Language Badlein',
        friendsHeading: 'Friends (4–4 Messages)',
        refHeading: 'Refer & Download',
        depositHeading: 'Buy Coins (Deposit)',
        waSupportTitle: 'WhatsApp Support',
        femaleOnlySeatToast: 'Ladkiyan sirf Host Seat par baith sakti hain.',
        maleNoRoomToast: 'Sabhi room full hain ya abhi koi room available nahi hai. Naye room ya kisi user ke exit hone ka wait karein.'
      }
    };

    function formatLocalizedGiftBanner(g) {
      const sender = g.fromName || 'Someone';
      const target = g.toName || 'Host';
      const emoji = g.emoji || '🎁';
      const itemName = g.giftName || 'Gift';

      if (g.giftId === 'chappal') {
        if (currentAppLang === 'hi') return `${emoji} ${sender} ने ${target} को चप्पल मारी`;
        if (currentAppLang === 'bho') return `${emoji} ${sender} ${target} के चप्पल मारलें`;
        if (currentAppLang === 'hinglish') return `${emoji} ${sender} ne ${target} ko chappal maari`;
        return `${emoji} ${sender} slapped ${target}`;
      }

      if (g.giftId === 'anda') {
        if (currentAppLang === 'hi') return `${emoji} ${sender} ने ${target} पर अंडा फोड़ा`;
        if (currentAppLang === 'bho') return `${emoji} ${sender} ${target} पर अंडा फोड़लें`;
        if (currentAppLang === 'hinglish') return `${emoji} ${sender} ne ${target} par anda phoda`;
        return `${emoji} ${sender} threw an egg at ${target}`;
      }

      if (g.giftId === 'tamatar') {
        if (currentAppLang === 'hi') return `${emoji} ${sender} ने ${target} पर टमाटर फेंका`;
        if (currentAppLang === 'bho') return `${emoji} ${sender} ${target} पर टमाटर फेकलें`;
        if (currentAppLang === 'hinglish') return `${emoji} ${sender} ne ${target} par tamatar fenka`;
        return `${emoji} ${sender} threw a tomato at ${target}`;
      }

      if (g.giftId === 'potty') {
        if (currentAppLang === 'hi') return `${emoji}🪰 ${sender} ने ${target} पर पॉटी फेंकी`;
        if (currentAppLang === 'bho') return `${emoji}🪰 ${sender} ${target} पर पॉटी फेकलें`;
        if (currentAppLang === 'hinglish') return `${emoji}🪰 ${sender} ne ${target} par potty fenki`;
        return `${emoji}🪰 ${sender} threw potty at ${target}`;
      }

      if (currentAppLang === 'hi') return `${emoji} ${sender} ने ${target} को ${itemName} भेजा`;
      if (currentAppLang === 'bho') return `${emoji} ${sender} ${target} के ${itemName} भेजले`;
      if (currentAppLang === 'hinglish') return `${emoji} ${sender} ne ${target} ko ${itemName} bheja`;
      return `${emoji} ${sender} sent ${itemName} to ${target}`;
    }

    function getStringsForLang(code) {
      return UI_STRINGS[code] || UI_STRINGS.en;
    }

    function t(key) {
      const s = getStringsForLang(currentAppLang);
      return s[key] || UI_STRINGS.en[key] || key;
    }

    let currentAppLang = localStorage.getItem('pankhi_app_lang') || 'en';
    let pendingSelectedLang = currentAppLang;

    function applyLanguage(code) {
      currentAppLang = code || 'en';
      pendingSelectedLang = currentAppLang;
      localStorage.setItem('pankhi_app_lang', currentAppLang);
      document.documentElement.lang = currentAppLang === 'hi' ? 'hi' : 'en';

      const setTxt = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };

      setTxt('authTitleText', t('authTitle'));
      setTxt('lblName', t('lblName'));
      setTxt('lblPhone', t('lblPhone'));
      setTxt('lblPassword', t('lblPassword'));
      setTxt('lblDp', t('lblDp'));
      setTxt('btnMale', t('btnMale'));
      setTxt('btnFemale', t('btnFemale'));
      setTxt('btnAuthSubmit', t('btnAuthSubmit'));
      setTxt('waHelpLabel', t('waHelp'));
      setTxt('dashTitle', t('dashTitle'));
      setTxt('modeVoiceTitle', t('voiceChat'));
      setTxt('modeRjTitle', t('rjRoom'));
      setTxt('modeVideoTitle', t('videoCall'));
      setTxt('modeGamingTitle', t('gaming'));
      setTxt('roomsListHeading', currentHubTab === 'rj' ? t('rjRoom') : t('availableRooms'));
      setTxt('roomSeatLockNotice', t('seatLockNotice'));
      setTxt('chatsHeading', t('chatsHeading'));
      setTxt('chatHintBanner', t('chatHintBanner'));
      setTxt('chipAll', t('chipAll'));
      setTxt('chipFriends', t('chipFriends'));
      setTxt('chipOnline', t('chipOnline'));
      setTxt('blockedHeading', t('blockedHeading'));
      setTxt('navHome', t('navHome'));
      setTxt('navChats', t('navChats'));
      setTxt('navWallet', t('navWallet'));
      setTxt('navProfile', t('navProfile'));
      setTxt('profileHeading', t('profileHeading'));
      setTxt('langChangeHeading', t('langHeading'));
      setTxt('friendsHeading', t('friendsHeading'));
      setTxt('refHeading', t('refHeading'));
      setTxt('depositHeading', t('depositHeading'));
      setTxt('waSupportTitle', t('waSupportTitle'));

      const langObj = SUPPORTED_LANGUAGES.find((x) => x.code === currentAppLang) || SUPPORTED_LANGUAGES[0];
      setTxt('currentLangBadge', langObj.label);
      renderLanguageGrids();
      renderLiveRoomsList();
      if (me) {
        renderCheckinUI();
        renderChatInbox();
        drawRoom();
      }
    }

    function renderLanguageGrids() {
      const postGrid = document.getElementById('postSignupLangGrid');
      const profGrid = document.getElementById('profileLangGrid');

      if (postGrid) {
        postGrid.innerHTML = SUPPORTED_LANGUAGES.map((l) => `
          <button type="button" class="lang-opt ${l.code === pendingSelectedLang ? 'active-lang' : ''}" onclick="pickPostSignupLang('${l.code}')">
            ${l.label}
          </button>
        `).join('');
      }

      if (profGrid) {
        profGrid.innerHTML = SUPPORTED_LANGUAGES.map((l) => `
          <button type="button" class="lang-opt ${l.code === currentAppLang ? 'active-lang' : ''}" onclick="selectProfileLanguage('${l.code}')">
            ${l.label}
          </button>
        `).join('');
      }
    }

    function pickPostSignupLang(code) {
      pendingSelectedLang = code;
      renderLanguageGrids();
    }

    async function confirmPostSignupLanguage() {
      applyLanguage(pendingSelectedLang);
      document.getElementById('postSignupLangModal').classList.add('hidden');
      if (me?._id) {
        fetch('/api/profile/language', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: me._id, preferredLanguage: currentAppLang })
        }).catch(() => {});
      }
    }

    async function selectProfileLanguage(code) {
      applyLanguage(code);
      showToast('Language updated');
      if (me?._id) {
        fetch('/api/profile/language', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: me._id, preferredLanguage: code })
        }).catch(() => {});
      }
    }

    const FALLBACK_PACKS = [
      { id: 'pack_50', rupees: 50, coins: 100, tag: 'Starter' },
      { id: 'pack_100', rupees: 100, coins: 200, tag: 'Popular' },
      { id: 'pack_200', rupees: 200, coins: 400, tag: 'Standard' },
      { id: 'pack_250', rupees: 250, coins: 500, tag: 'Value' },
      { id: 'pack_500', rupees: 500, coins: 1000, tag: 'Mega' },
      { id: 'pack_600_offer', rupees: 600, coins: 1500, tag: '🔥 Offer 1500' },
      { id: 'pack_800_offer', rupees: 800, coins: 2000, tag: '🔥 Offer 2000' }
    ];

    const socket = io({ reconnection: true, reconnectionAttempts: Infinity, reconnectionDelay: 500 });

    function getOrCreateDeviceId() {
      let id = localStorage.getItem('pankhi_device_id');
      if (!id) {
        id = 'dev_' + Math.random().toString(36).slice(2) + '_' + Date.now().toString(36);
        localStorage.setItem('pankhi_device_id', id);
      }
      return id;
    }

    const myDeviceId = getOrCreateDeviceId();
    const SESSION_KEY = 'pankhi_saved_session_v1';
    const CACHED_USER_KEY = 'pankhi_cached_user_v1';

    let me = null;
    let pendingAvatarData = '';
    let chosenGender = 'male';
    let femaleVoiceVerified = false;
    let femaleVoiceScore = 0;
    let selectedPackId = 'pack_50';
    let freeMode = false;
    let agoraAppId = DEFAULT_AGORA_APP_ID;

    let adminSessionToken = '';
    let adminQr1Data = '';
    let adminQr2Data = '';

    let otpVerifiedPhone = '';
    let otpCooldownTimer = null;
    let otpCooldownLeft = 0;

    let selectedGiftTargetId = '';
    const activeSpeakersMap = new Map();
    let lastBroadcastSpeaking = false;
    let speakerLevelPollTimer = null;
    let giftBannerTimer = null;

    let currentHubTab = 'voice';
    let roomCategoryFilter = 'all';
    let roomsList = [];
    let currentRoomId = incomingRoomParam || '';
    let activeRoomOpened = Boolean(incomingRoomParam) && !(isNormalMobileBrowser && !isSecretAdminUrl);
    let autoSeatAttemptedRoomId = '';
    let room = {
      roomId: 'pankhi-ambient-1',
      roomType: 'friend_making',
      title: 'Dil Ki Baat Adda',
      hostSeats: [null, null],
      seats: Array(6).fill(null),
      seatRequests: [],
      messages: [],
      music: { currentTrack: null, isPlaying: false, startedAt: 0, pausedAtSec: 0, queue: [] }
    };

    let checkinServerState = null;

    let musicDrawerOpen = false;
    let musicSearchTracks = [];
    let musicVolumeLevel = 0.65;
    let musicDuckedActive = false;
    let musicTickerTimer = null;
    let lastSyncedTrackId = '';

    let inspectedProfileData = null;
    let profileFollowTab = 'followers';

    let chatFilterMode = 'all';
    let friendIds = [];
    let blockedIds = [];
    let onlinePeople = [];
    let blockedPeople = [];
    let activeDmPartner = null;
    let dmMessages = [];

    let incomingCallData = null;
    let activeCallSession = null;
    let ringToneTimer = null;
    let ringTimeoutTimer = null;
    let callBillingTimer = null;
    let callDurationTimer = null;
    let callConnectedAt = 0;

    let dmRecorder = null;
    let dmAudioChunks = [];
    let isRecordingDmVoice = false;

    let heartbeatTimer = null;
    let seatBillingTimer = null;
    let hostBillingTimer = null;
    let roomClockTimer = null;
    let micEnabled = true;

    let agoraClient = null;
    let agoraLocalAudioTrack = null;
    let activeAgoraChannel = null;
    let joiningAgoraChannel = null;
    const remoteAudioTracksMap = new Map();

    let appConfig = {
      freeMode: false,
      adminUpiId: '',
      adminQrImage: '',
      adminUpiId2: '',
      adminQrImage2: '',
      adminPayeeName: 'Pankhi Official',
      paymentNote: 'Pankhi Coins Recharge',
      whatsappNumber: '919756790689',
      packs: FALLBACK_PACKS
    };

    function playGiftSoundEffect(giftId) {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();

        if (giftId === 'chappal') {
          [0, 0.13, 0.26, 0.39].forEach((offsetSec) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(240, ctx.currentTime + offsetSec);
            osc.frequency.exponentialRampToValueAtTime(65, ctx.currentTime + offsetSec + 0.085);
            gain.gain.setValueAtTime(0.26, ctx.currentTime + offsetSec);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offsetSec + 0.095);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + offsetSec);
            osc.stop(ctx.currentTime + offsetSec + 0.1);
          });
          setTimeout(() => ctx.close().catch(() => {}), 650);
          return;
        }

        if (giftId === 'anda' || giftId === 'tamatar') {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(giftId === 'anda' ? 320 : 210, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(55, ctx.currentTime + 0.18);
          gain.gain.setValueAtTime(0.22, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 0.21);
          setTimeout(() => ctx.close().catch(() => {}), 350);
          return;
        }

        if (giftId === 'potty') {
          [0, 0.12, 0.24, 0.36, 0.48].forEach((offsetSec) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(195 + (offsetSec * 90), ctx.currentTime + offsetSec);
            gain.gain.setValueAtTime(0.08, ctx.currentTime + offsetSec);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offsetSec + 0.08);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + offsetSec);
            osc.stop(ctx.currentTime + offsetSec + 0.09);
          });
          setTimeout(() => ctx.close().catch(() => {}), 700);
          return;
        }

        const notesMap = {
          gulab: [523.25, 659.25, 783.99],
          chocolate: [440, 554.37, 659.25, 880],
          dil: [587.33, 739.99, 880, 1174.66],
          ring: [659.25, 880, 1046.5, 1318.5]
        };
        const notes = notesMap[giftId] || [523.25, 659.25, 783.99];
        notes.forEach((freq, idx) => {
          const t0 = ctx.currentTime + idx * 0.11;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t0);
          gain.gain.setValueAtTime(0.14, t0);
          gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t0);
          osc.stop(t0 + 0.24);
        });
        setTimeout(() => ctx.close().catch(() => {}), 800);
      } catch (_) {}
    }

    function triggerNativeMessageAlert(senderName, text) {
      if (document.visibilityState === 'visible') return;
      try {
        if (window.PankhiNative && typeof window.PankhiNative.showMessageNotification === 'function') {
          window.PankhiNative.showMessageNotification(senderName || 'Pankhi', text || 'New message');
        }
      } catch (_) {}
    }

    async function fetchCheckinStatus() {
      if (!me?._id) return;
      try {
        const res = await fetch('/api/checkin/status?userId=' + encodeURIComponent(me._id));
        const data = await res.json();
        if (data.success && data.checkin) {
          checkinServerState = data.checkin;
          renderCheckinUI();
        }
      } catch (_) {}
    }

    function renderCheckinUI() {
      const gridEl = document.getElementById('checkinDaysGrid');
      const btnEl = document.getElementById('btnClaimCheckin');
      const badgeEl = document.getElementById('checkinStreakBadge');
      const subEl = document.getElementById('checkinSubStatus');
      if (!gridEl || !btnEl || !badgeEl) return;

      const st = checkinServerState || {
        activeDayIndex: 0,
        claimedToday: false,
        rewardToday: 10,
        rewards: WEEKLY_CHECKIN_REWARDS
      };

      const rewards = st.rewards || WEEKLY_CHECKIN_REWARDS;
      const activeIdx = Math.max(0, Math.min(6, Number(st.activeDayIndex || 0)));
      badgeEl.textContent = `Day ${activeIdx + 1}/7`;

      gridEl.innerHTML = rewards.map((coins, idx) => {
        const isDone = st.claimedToday ? idx <= activeIdx : idx < activeIdx;
        const isToday = !st.claimedToday && idx === activeIdx;
        const cls = isDone ? 'done' : (isToday ? 'today' : '');
        return `
          <div class="checkin-day ${cls}">
            <span style="font-size:9px; color:var(--muted);">D${idx + 1}</span>
            <span style="font-size:11px; font-weight:900; color:#fcd34d;">+${coins}</span>
            <span style="font-size:9px;">${isDone ? '✅' : (isToday ? '🎁' : '•')}</span>
          </div>
        `;
      }).join('');

      const rewardToday = rewards[activeIdx] || 10;
      if (st.claimedToday) {
        btnEl.disabled = true;
        btnEl.textContent = `✅ Claimed Today (+${rewardToday}c)`;
        if (subEl) subEl.textContent = 'Come back tomorrow to keep streak';
      } else {
        btnEl.disabled = false;
        btnEl.textContent = `🎁 Claim Day ${activeIdx + 1} (+${rewardToday} Coins)`;
        if (subEl) subEl.textContent = 'Miss a day = resets to Day 1 (10c)';
      }
    }

    async function claimDailyCheckin() {
      if (!me?._id) return;
      try {
        const res = await fetch('/api/checkin/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: me._id })
        });
        const data = await res.json();
        if (!data.success) {
          return showToast(data.error || 'Already claimed');
        }
        if (typeof data.coins === 'number') me.coins = data.coins;
        if (typeof data.earnedCoins === 'number') me.earnedCoins = data.earnedCoins;
        checkinServerState = data.checkin;
        refreshHeader();
        renderCheckinUI();
        showToast(`+${data.rewardCoins} Coins Claimed ✅`);
      } catch (_) {
        showToast('Network error');
      }
    }

    function renderGiftBreakdownHtml(countsObj = {}) {
      return GIFT_DISPLAY_ITEMS.map((item) => {
        const val = Number(countsObj?.[item.id] || 0);
        return `
          <div class="gift-mini-card">
            <div style="font-size:14px;">${item.emoji}</div>
            <div style="color:#fcd34d; font-size:11px;">${val}</div>
            <div style="color:var(--muted);">${item.label}</div>
          </div>
        `;
      }).join('');
    }

    function renderProfileFollowList() {
      const headingEl = document.getElementById('modalFollowListHeading');
      const bodyEl = document.getElementById('modalFollowListBody');
      const fBtn = document.getElementById('btnTabFollowers');
      const fgBtn = document.getElementById('btnTabFollowing');
      if (!headingEl || !bodyEl || !inspectedProfileData) return;

      const isFollowers = profileFollowTab === 'followers';
      headingEl.textContent = isFollowers ? 'Followers' : 'Following';
      fBtn?.classList.toggle('active', isFollowers);
      fgBtn?.classList.toggle('active', !isFollowers);

      const list = isFollowers
        ? (inspectedProfileData.followersList || [])
        : (inspectedProfileData.followingList || []);

      if (!list.length) {
        bodyEl.innerHTML = '<div style="font-size:12px; color:var(--muted);">—</div>';
        return;
      }

      bodyEl.innerHTML = list.map((u) => `
        <div class="person-card" onclick='openUserProfileModal("${u._id}")' style="cursor:pointer;">
          <div style="display:flex; align-items:center; gap:9px;">
            <div class="mini-avatar" style="width:36px; height:36px; font-size:14px;">${renderAvatarHtml(u.avatar, u.name)}</div>
            <div>
              <div style="font-weight:800; font-size:13px;">${u.name}</div>
              <div style="font-size:10px; color:var(--muted);">${u.language || 'Hindi'}</div>
            </div>
          </div>
          <span class="status-dot ${u.isOnline ? 'status-online' : 'status-offline'}">${u.isOnline ? '● Online' : 'Offline'}</span>
        </div>
      `).join('');
    }

    function switchProfileFollowTab(tab) {
      profileFollowTab = tab === 'following' ? 'following' : 'followers';
      renderProfileFollowList();
    }

    async function openUserProfileModal(targetUserId) {
      if (!targetUserId) return;
      const tid = String(targetUserId);
      const modal = document.getElementById('userProfileModal');
      if (!modal) return;

      profileFollowTab = 'followers';
      modal.classList.remove('hidden');
      document.getElementById('modalProfileName').textContent = 'Loading...';
      document.getElementById('modalProfileSub').textContent = '';

      try {
        const viewerParam = me?._id ? `&viewerId=${encodeURIComponent(me._id)}` : '';
        const res = await fetch(`/api/user/profile?targetUserId=${encodeURIComponent(tid)}${viewerParam}`);
        const data = await res.json();
        if (!data.success || !data.profile) {
          closeUserProfileModal();
          return;
        }

        const p = data.profile;
        inspectedProfileData = p;

        document.getElementById('modalProfileDp').innerHTML = renderAvatarHtml(p.avatar, p.name);
        document.getElementById('modalProfileName').textContent = p.name;
        document.getElementById('modalProfileRoleBadge').textContent = p.isRj ? '🎧 RJ' : (p.gender === 'female' ? '🎙️ Host' : '👤 Member');
        document.getElementById('modalProfileSub').textContent = `${p.language || 'Hindi'} • ${p.isOnline ? '● Online' : 'Offline'}`;

        document.getElementById('modalFollowersCount').textContent = `${p.followersCount ?? 0}`;
        document.getElementById('modalFollowingCount').textContent = `${p.followingCount ?? 0}`;
        document.getElementById('modalLikesCount').textContent = `${p.likesCount ?? 0}`;
        document.getElementById('modalGiftsGivenCount').textContent = `${p.giftsSentCount ?? 0}`;
        document.getElementById('modalGiftsReceivedCount').textContent = `${p.giftsReceivedCount ?? 0}`;

        const breakdownEl = document.getElementById('modalGiftBreakdownGrid');
        if (breakdownEl) {
          breakdownEl.innerHTML = renderGiftBreakdownHtml(p.giftCountsReceived || {});
        }

        renderProfileFollowList();

        const isSelf = me && String(me._id) === String(p._id);
        const likeBtn = document.getElementById('btnModalLike');
        const followBtn = document.getElementById('btnModalFollow');
        const dmBtn = document.getElementById('btnModalDm');
        const blkBtn = document.getElementById('btnModalBlock');

        likeBtn.classList.remove('hidden');
        likeBtn.textContent = p.isLiked ? '👍 Liked' : '👍 Like';
        likeBtn.classList.toggle('live-pulse', Boolean(p.isLiked));

        if (isSelf) {
          followBtn.classList.add('hidden');
          dmBtn.classList.add('hidden');
          blkBtn.classList.add('hidden');
        } else {
          followBtn.classList.remove('hidden');
          dmBtn.classList.remove('hidden');
          blkBtn.classList.remove('hidden');
          followBtn.textContent = p.isFollowing ? '✓ Following' : '+ Follow';
          followBtn.classList.toggle('live-pulse', !p.isFollowing);
        }
      } catch (_) {
        closeUserProfileModal();
      }
    }

    function closeUserProfileModal() {
      inspectedProfileData = null;
      document.getElementById('userProfileModal')?.classList.add('hidden');
    }

    async function toggleLikeInModal() {
      if (!me?._id || !inspectedProfileData?._id) return;
      try {
        const res = await fetch('/api/user/like', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            viewerId: me._id,
            targetUserId: inspectedProfileData._id
          })
        });
        const data = await res.json();
        if (!data.success) return;

        inspectedProfileData.isLiked = data.isLiked;
        inspectedProfileData.likesCount = data.likesCount;
        document.getElementById('modalLikesCount').textContent = `${data.likesCount ?? 0}`;

        const likeBtn = document.getElementById('btnModalLike');
        likeBtn.textContent = data.isLiked ? '👍 Liked' : '👍 Like';
        likeBtn.classList.toggle('live-pulse', Boolean(data.isLiked));
        showToast(data.isLiked ? 'Liked 👍' : 'Like removed');
      } catch (_) {}
    }

    async function toggleFollowInModal() {
      if (!me?._id || !inspectedProfileData?._id) return;
      try {
        const res = await fetch('/api/user/follow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            viewerId: me._id,
            targetUserId: inspectedProfileData._id
          })
        });
        const data = await res.json();
        if (!data.success) return;

        inspectedProfileData.isFollowing = data.isFollowing;
        inspectedProfileData.followersCount = data.followersCount;
        document.getElementById('modalFollowersCount').textContent = `${data.followersCount ?? 0}`;

        const followBtn = document.getElementById('btnModalFollow');
        followBtn.textContent = data.isFollowing ? '✓ Following' : '+ Follow';
        followBtn.classList.toggle('live-pulse', !data.isFollowing);
        showToast(data.isFollowing ? 'Following ✅' : 'Unfollowed');
        loadProfileSummary();
        openUserProfileModal(inspectedProfileData._id);
      } catch (_) {}
    }

    function openDmFromProfileModal() {
      if (!inspectedProfileData) return;
      const target = { ...inspectedProfileData };
      closeUserProfileModal();
      openDmWith(target);
    }

    async function blockFromProfileModal() {
      if (!inspectedProfileData?._id) return;
      const tid = inspectedProfileData._id;
      closeUserProfileModal();
      await toggleBlock(tid);
    }

    function getEffectiveMusicVolume() {
      return musicDuckedActive ? Math.min(musicVolumeLevel, 0.08) : musicVolumeLevel;
    }

    function applyMusicDuckingState(shouldDuck) {
      musicDuckedActive = Boolean(shouldDuck);
      const audioEl = document.getElementById('roomMusicAudioEl');
      if (audioEl) {
        audioEl.volume = getEffectiveMusicVolume();
      }
    }

    function formatMinSec(totalSec) {
      const safe = Math.max(0, Math.floor(Number(totalSec) || 0));
      const mm = String(Math.floor(safe / 60)).padStart(2, '0');
      const ss = String(safe % 60).padStart(2, '0');
      return `${mm}:${ss}`;
    }

    function setMusicAudioStatus(txt, color = '#94a3b8') {
      const el = document.getElementById('musicAudioStatus');
      if (el) {
        el.textContent = txt;
        el.style.color = color;
      }
    }

    function stopRoomMusicAudio() {
      const audioEl = document.getElementById('roomMusicAudioEl');
      lastSyncedTrackId = '';
      if (!audioEl) return;
      try {
        audioEl.pause();
        audioEl.removeAttribute('src');
        audioEl.load();
      } catch (_) {}
      setMusicAudioStatus('Stopped', '#94a3b8');
    }

    function updateMusicTimeReadout() {
      const timeEl = document.getElementById('musicTimeReadout');
      const audioEl = document.getElementById('roomMusicAudioEl');
      if (!timeEl) return;

      const m = room?.music || {};
      const tr = m.currentTrack;
      if (!tr) {
        timeEl.textContent = '00:00 / 00:00';
        return;
      }

      let curSec = Number(m.pausedAtSec || 0);
      if (m.isPlaying && m.startedAt) {
        curSec = Math.max(0, (Date.now() - Number(m.startedAt)) / 1000);
      } else if (audioEl && !Number.isNaN(audioEl.currentTime) && audioEl.currentTime > 0) {
        curSec = audioEl.currentTime;
      }

      const durSec = (audioEl && audioEl.duration && isFinite(audioEl.duration) && audioEl.duration > 0)
        ? audioEl.duration
        : Number(tr.durationSec || 0);

      timeEl.textContent = `${formatMinSec(curSec)} / ${formatMinSec(durSec)}`;
    }

    function startMusicTicker() {
      if (musicTickerTimer) clearInterval(musicTickerTimer);
      musicTickerTimer = setInterval(() => {
        if (!activeRoomOpened) return;
        updateMusicTimeReadout();
      }, 600);
    }

    function attachAudioElementListeners() {
      const audioEl = document.getElementById('roomMusicAudioEl');
      if (!audioEl || audioEl.__bound) return;
      audioEl.__bound = true;

      audioEl.addEventListener('playing', () => {
        setMusicAudioStatus(musicDuckedActive ? 'Playing (Duck) ♪' : 'Playing ♪', '#86efac');
      });
      audioEl.addEventListener('waiting', () => {
        setMusicAudioStatus('Buffering...', '#fcd34d');
      });
      audioEl.addEventListener('pause', () => {
        if (room?.music?.isPlaying) {
          setMusicAudioStatus('Tap Play for Sound', '#fcd34d');
        } else {
          setMusicAudioStatus('Paused', '#94a3b8');
        }
      });
      audioEl.addEventListener('ended', () => {
        if (room?.music?.isPlaying && me && currentRoomId && amIHostInCurrentRoom()) {
          socket.emit('room:music_next', { roomId: currentRoomId, userId: me._id });
        }
      });
      audioEl.addEventListener('error', () => {
        setMusicAudioStatus('Stream Error — Try Another', '#fca5a5');
      });
    }

    function syncRoomMusicPlayer() {
      attachAudioElementListeners();
      const audioEl = document.getElementById('roomMusicAudioEl');
      const nowTxt = document.getElementById('musicNowPlayingText');
      const btnPlay = document.getElementById('btnMusicPlayPause');
      if (!audioEl) return;

      if (!activeRoomOpened) {
        stopRoomMusicAudio();
        updateMusicTimeReadout();
        return;
      }

      const m = room?.music || {};
      const tr = m.currentTrack;

      if (nowTxt) {
        if (!tr) {
          nowTxt.textContent = 'No track selected';
        } else {
          nowTxt.textContent = `${m.isPlaying ? '▶' : '⏸'} ${tr.title} • ${tr.artist || 'Music'}`;
        }
      }

      if (btnPlay) {
        btnPlay.textContent = m.isPlaying ? '⏸ Pause' : '▶ Play';
        btnPlay.classList.toggle('live-pulse', !m.isPlaying);
      }

      updateMusicTimeReadout();

      if (!tr || !tr.audioUrl) {
        stopRoomMusicAudio();
        return;
      }

      audioEl.volume = getEffectiveMusicVolume();
      const targetSrc = String(tr.audioUrl);
      const trackKey = `${tr.id}::${targetSrc}`;
      const trackChanged = lastSyncedTrackId !== trackKey;

      let targetSec = Number(m.pausedAtSec || 0);
      if (m.isPlaying && m.startedAt) {
        targetSec = Math.max(0, (Date.now() - Number(m.startedAt)) / 1000);
      }

      const applyPlayback = () => {
        if (trackChanged || Math.abs((audioEl.currentTime || 0) - targetSec) > 2.2) {
          try {
            audioEl.currentTime = targetSec;
          } catch (_) {}
        }
        lastSyncedTrackId = trackKey;

        if (m.isPlaying) {
          const playPromise = audioEl.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              setMusicAudioStatus('Tap Play for Sound', '#fcd34d');
            });
          }
        } else {
          audioEl.pause();
          setMusicAudioStatus('Paused', '#94a3b8');
        }
      };

      if (trackChanged) {
        audioEl.src = targetSrc;
        audioEl.load();
      }

      if (audioEl.readyState >= 1) {
        applyPlayback();
      } else {
        audioEl.onloadedmetadata = () => {
          audioEl.onloadedmetadata = null;
          applyPlayback();
        };
      }
    }

    function setMusicVolume(val) {
      const pct = Math.max(0, Math.min(100, Number(val) || 0));
      musicVolumeLevel = pct / 100;
      const lbl = document.getElementById('musicVolValue');
      if (lbl) lbl.textContent = `${pct}%`;
      const audioEl = document.getElementById('roomMusicAudioEl');
      if (audioEl) audioEl.volume = getEffectiveMusicVolume();
    }

    function toggleMusicDrawer() {
      if (!amIHostInCurrentRoom()) return;
      musicDrawerOpen = !musicDrawerOpen;
      const box = document.getElementById('musicSearchControls');
      if (box) box.classList.toggle('hidden', !musicDrawerOpen);
      if (musicDrawerOpen && !musicSearchTracks.length) {
        searchMusicCatalogClient();
      }
    }

    async function searchMusicCatalogClient() {
      const q = String(document.getElementById('musicSearchInp')?.value || '').trim();
      const mood = room?.roomType || '';
      setMusicAudioStatus('Searching...', '#5eead4');
      try {
        const url = `/api/music/search?q=${encodeURIComponent(q)}&mood=${encodeURIComponent(mood)}`;
        const res = await fetch(url);
        const data = await res.json();
        musicSearchTracks = data.tracks || [];
        renderMusicSearchResults();
        setMusicAudioStatus(room?.music?.isPlaying ? 'Playing ♪' : 'Ready', room?.music?.isPlaying ? '#86efac' : '#94a3b8');
      } catch (_) {
        setMusicAudioStatus('Search failed', '#fca5a5');
      }
    }

    function renderMusicSearchResults() {
      const box = document.getElementById('musicSearchResultsBox');
      if (!box) return;
      if (!musicSearchTracks.length) {
        box.innerHTML = '<div style="font-size:11px; color:var(--muted);">No matching track</div>';
        return;
      }
      box.innerHTML = musicSearchTracks.map((tr) => `
        <div class="music-track-row">
          <div style="min-width:0;">
            <div style="font-size:12px; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${tr.title}</div>
            <div style="font-size:10px; color:var(--muted);">${tr.artist} • ${formatMinSec(tr.durationSec)}</div>
          </div>
          <div style="display:flex; gap:4px; flex-shrink:0;">
            <button type="button" class="pill-btn live-pulse" onclick='playRoomTrackByObj(${JSON.stringify(tr)})'>▶ Play</button>
            <button type="button" class="pill-btn" onclick='queueRoomTrackByObj(${JSON.stringify(tr)})'>+ Queue</button>
          </div>
        </div>
      `).join('');
    }

    function playRoomTrackByObj(tr) {
      if (!me || !currentRoomId || !tr || !amIHostInCurrentRoom()) return;
      room.music = {
        ...(room.music || {}),
        currentTrack: tr,
        isPlaying: true,
        pausedAtSec: 0,
        startedAt: Date.now()
      };
      syncRoomMusicPlayer();
      socket.emit('room:music_play', {
        roomId: currentRoomId,
        userId: me._id,
        trackId: tr.id,
        trackData: tr
      });
    }

    function queueRoomTrackByObj(tr) {
      if (!me || !currentRoomId || !tr || !amIHostInCurrentRoom()) return;
      socket.emit('room:music_queue_add', {
        roomId: currentRoomId,
        userId: me._id,
        trackId: tr.id,
        trackData: tr
      });
      showToast('Added to queue');
    }

    function toggleRoomMusicPlay() {
      if (!me || !currentRoomId || !amIHostInCurrentRoom()) return;
      const audioEl = document.getElementById('roomMusicAudioEl');
      if (room?.music?.isPlaying && room?.music?.currentTrack) {
        const curSec = Number(audioEl?.currentTime || 0);
        room.music = {
          ...room.music,
          isPlaying: false,
          pausedAtSec: curSec
        };
        syncRoomMusicPlayer();
        socket.emit('room:music_pause', {
          roomId: currentRoomId,
          userId: me._id,
          currentSec: curSec
        });
      } else {
        const chosenTrack =
          room?.music?.currentTrack ||
          (musicSearchTracks && musicSearchTracks[0]) ||
          null;
        const resumeSec = Number(room?.music?.pausedAtSec || 0);
        if (chosenTrack) {
          room.music = {
            ...(room.music || {}),
            currentTrack: chosenTrack,
            isPlaying: true,
            pausedAtSec: resumeSec,
            startedAt: Date.now() - resumeSec * 1000
          };
          syncRoomMusicPlayer();
        }
        socket.emit('room:music_play', {
          roomId: currentRoomId,
          userId: me._id,
          trackId: chosenTrack?.id || '',
          trackData: chosenTrack
        });
      }
    }

    function nextRoomMusic() {
      if (!me || !currentRoomId || !amIHostInCurrentRoom()) return;
      socket.emit('room:music_next', { roomId: currentRoomId, userId: me._id });
    }

    function setOtpStatus(msg, mode = '') {
      const el = document.getElementById('otpStatusBox');
      if (!el) return;
      el.textContent = msg || '';
      el.classList.remove('err', 'ok');
      if (mode) el.classList.add(mode);
    }

    function normalizeClientPhone(raw) {
      const digits = String(raw || '').replace(/\D/g, '');
      if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
      if (digits.length === 10) return digits;
      return '';
    }

    function onPhoneInputChanged() {
      const curPhone = normalizeClientPhone(document.getElementById('inpPhone').value);
      if (otpVerifiedPhone && curPhone !== otpVerifiedPhone) {
        otpVerifiedPhone = '';
        const vBtn = document.getElementById('btnVerifyOtp');
        if (vBtn) {
          vBtn.textContent = 'Verify';
          vBtn.classList.remove('live-pulse');
        }
        setOtpStatus('नंबर बदला है, कृपया नया OTP भेजें', '');
      }
    }

    function startOtpResendCooldown(sec) {
      otpCooldownLeft = Math.max(1, Number(sec) || 45);
      const sendBtn = document.getElementById('btnSendOtp');
      if (otpCooldownTimer) clearInterval(otpCooldownTimer);

      const tick = () => {
        if (!sendBtn) return;
        if (otpCooldownLeft > 0) {
          sendBtn.disabled = true;
          sendBtn.textContent = `${otpCooldownLeft}s`;
          otpCooldownLeft -= 1;
        } else {
          sendBtn.disabled = false;
          sendBtn.textContent = 'Resend';
          clearInterval(otpCooldownTimer);
          otpCooldownTimer = null;
        }
      };

      tick();
      otpCooldownTimer = setInterval(tick, 1000);
    }

    async function sendSignupOtp() {
      const phone = normalizeClientPhone(document.getElementById('inpPhone').value);
      if (!phone) {
        setOtpStatus('सही 10 अंकों का मोबाइल नंबर डालें', 'err');
        return;
      }

      const sendBtn = document.getElementById('btnSendOtp');
      sendBtn.disabled = true;
      setOtpStatus('OTP भेजा जा रहा है...', '');

      try {
        const res = await fetch('/api/auth/send-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone, deviceId: myDeviceId })
        });
        const data = await res.json();
        if (!data.success) {
          if (data.retryAfterSec) {
            startOtpResendCooldown(data.retryAfterSec);
          } else {
            sendBtn.disabled = false;
          }
          setOtpStatus(data.error || 'OTP भेजने में त्रुटि आई', 'err');
          return;
        }

        otpVerifiedPhone = '';
        const vBtn = document.getElementById('btnVerifyOtp');
        if (vBtn) {
          vBtn.textContent = 'Verify';
          vBtn.classList.remove('live-pulse');
        }
        startOtpResendCooldown(data.resendAfterSec || 45);
        setOtpStatus('OTP भेज दिया गया है (5 मिनट तक वैध)', 'ok');
        showToast('OTP Sent');
      } catch (_) {
        sendBtn.disabled = false;
        setOtpStatus('नेटवर्क त्रुटि, फिर प्रयास करें', 'err');
      }
    }

    async function verifySignupOtp() {
      const phone = normalizeClientPhone(document.getElementById('inpPhone').value);
      const otp = String(document.getElementById('inpOtp').value || '').trim();

      if (!phone) {
        setOtpStatus('पहले मोबाइल नंबर डालें', 'err');
        return;
      }
      if (!/^\d{6}$/.test(otp)) {
        setOtpStatus('6 अंकों का OTP डालें', 'err');
        return;
      }

      const vBtn = document.getElementById('btnVerifyOtp');
      vBtn.disabled = true;

      try {
        const res = await fetch('/api/auth/verify-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone, otp, deviceId: myDeviceId })
        });
        const data = await res.json();
        vBtn.disabled = false;

        if (!data.success) {
          otpVerifiedPhone = '';
          vBtn.classList.remove('live-pulse');
          setOtpStatus(data.error || 'OTP वेरिफ़िकेशन असफल', 'err');
          return;
        }

        otpVerifiedPhone = phone;
        vBtn.textContent = 'Verified ✅';
        vBtn.classList.add('live-pulse');
        setOtpStatus('OTP वेरिफ़ाई हो गया ✅', 'ok');
        showToast('OTP Verified');
      } catch (_) {
        vBtn.disabled = false;
        setOtpStatus('OTP जाँचने में त्रुटि आई', 'err');
      }
    }

    function setDiag(msg) {
      const diagEl = document.getElementById('callDiagStatus');
      if (diagEl) diagEl.textContent = msg;
    }

    function resetRoomClientState(nextRoomId = '') {
      stopRoomMusicAudio();
      applyMusicDuckingState(false);
      currentRoomId = nextRoomId;
      autoSeatAttemptedRoomId = '';
      activeSpeakersMap.clear();
      lastBroadcastSpeaking = false;
      room = {
        roomId: nextRoomId || 'pankhi-ambient-1',
        roomType: 'friend_making',
        title: '',
        hostSeats: [null, null],
        seats: Array(6).fill(null),
        seatRequests: [],
        messages: [],
        music: { currentTrack: null, isPlaying: false, startedAt: 0, pausedAtSec: 0, queue: [] }
      };
      const streamEl = document.getElementById('chatStream');
      if (streamEl) streamEl.innerHTML = '';
      const bannerEl = document.getElementById('roomLiveGiftBanner');
      if (bannerEl) bannerEl.classList.add('hidden');
      const nowTxt = document.getElementById('musicNowPlayingText');
      if (nowTxt) nowTxt.textContent = 'No track selected';
      updateMusicTimeReadout();
    }

    function showToast(text) {
      const el = document.getElementById('toastBanner');
      el.textContent = text;
      el.classList.remove('hidden');
      clearTimeout(window.__toastTimer);
      window.__toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
    }

    function setAudioBadge(label, active) {
      const el = document.getElementById('audioStateText');
      if (!el) return;
      el.textContent = label;
      el.style.color = active ? '#86efac' : '#94a3b8';
    }

    function renderAvatarHtml(avatarStr, fallbackLetter) {
      if (avatarStr && avatarStr.startsWith('data:image')) {
        return `<img src="${avatarStr}" alt="DP" />`;
      }
      return (fallbackLetter || 'P')[0].toUpperCase();
    }

    function formatStayTimer(joinedAt) {
      if (!joinedAt) return '00:00';
      const sec = Math.max(0, Math.floor((Date.now() - Number(joinedAt)) / 1000));
      return formatMinSec(sec);
    }

    function amISeatedInCurrentRoom() {
      if (!me || !room) return false;
      const uidStr = String(me._id);
      const inHost = (room.hostSeats || []).some((h) => h && String(h.userId) === uidStr);
      const inSeat = (room.seats || []).some((s) => s && String(s.userId) === uidStr);
      return inHost || inSeat;
    }

    function amIHostInCurrentRoom() {
      if (!me || !room || !Array.isArray(room.hostSeats)) return false;
      return room.hostSeats.some((h) => h && String(h.userId) === String(me._id));
    }

    function canCurrentUserCreateRoom() {
      if (!me) return false;
      return me.gender === 'female' || Boolean(me.isRj);
    }

    function syncCreateRoomButtonVisibility() {
      const box = document.getElementById('createRoomBox');
      if (!box) return;
      box.classList.toggle('hidden', !canCurrentUserCreateRoom());
      const typeSel = document.getElementById('newRoomTypeSel');
      if (typeSel) {
        const rjOpt = typeSel.querySelector('option[value="rj"]');
        if (rjOpt) rjOpt.disabled = !Boolean(me?.isRj);
        if (currentHubTab === 'rj' && me?.isRj) {
          typeSel.value = 'rj';
        } else if (typeSel.value === 'rj' && !me?.isRj) {
          typeSel.value = 'friend_making';
        }
      }
    }

    function setRoomCategoryFilter(cat) {
      roomCategoryFilter = cat || 'all';
      document.getElementById('rtChipAll')?.classList.toggle('active', roomCategoryFilter === 'all');
      document.getElementById('rtChipFriend')?.classList.toggle('active', roomCategoryFilter === 'friend_making');
      document.getElementById('rtChipLove')?.classList.toggle('active', roomCategoryFilter === 'love');
      document.getElementById('rtChipBreakup')?.classList.toggle('active', roomCategoryFilter === 'breakup');
      renderLiveRoomsList();
    }

    function selectHubMode(mode) {
      currentHubTab = mode;
      document.getElementById('hubVoiceBtn').classList.toggle('active-mode', mode === 'voice');
      document.getElementById('hubRjBtn').classList.toggle('active-mode', mode === 'rj');
      document.getElementById('hubVideoBtn').classList.toggle('active-mode', mode === 'video');
      document.getElementById('hubGamingBtn').classList.toggle('active-mode', mode === 'gaming');

      const soonBox = document.getElementById('comingSoonBox');
      const soonTitle = document.getElementById('comingSoonTitle');
      const soonDesc = document.getElementById('comingSoonDesc');
      const voiceSec = document.getElementById('voiceRoomsSection');
      const filterRow = document.getElementById('roomTypeFilterChips');

      if (mode === 'video') {
        voiceSec.classList.add('hidden');
        soonBox.classList.remove('hidden');
        soonTitle.textContent = `📹 ${t('videoCall')}`;
        soonDesc.textContent = 'Coming soon';
      } else if (mode === 'gaming') {
        voiceSec.classList.add('hidden');
        soonBox.classList.remove('hidden');
        soonTitle.textContent = `🎮 ${t('gaming')}`;
        soonDesc.textContent = 'Coming soon';
      } else {
        soonBox.classList.add('hidden');
        voiceSec.classList.remove('hidden');
        if (filterRow) filterRow.classList.toggle('hidden', mode === 'rj');
        document.getElementById('roomsListHeading').textContent =
          mode === 'rj' ? t('rjRoom') : t('availableRooms');
        syncCreateRoomButtonVisibility();
        renderLiveRoomsList();
      }
    }

    async function detectFaceCropRect(imgEl) {
      const w = imgEl.naturalWidth || imgEl.width;
      const h = imgEl.naturalHeight || imgEl.height;
      if (!w || !h) return null;

      if (typeof window.FaceDetector === 'function') {
        try {
          const detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
          const faces = await detector.detect(imgEl);
          if (faces && faces.length > 0) {
            let minX = w, minY = h, maxX = 0, maxY = 0;
            faces.forEach((f) => {
              const box = f.boundingBox;
              if (!box) return;
              minX = Math.min(minX, box.x);
              minY = Math.min(minY, box.y);
              maxX = Math.max(maxX, box.x + box.width);
              maxY = Math.max(maxY, box.y + box.height);
            });
            if (maxX > minX && maxY > minY) {
              const faceW = maxX - minX;
              const faceH = maxY - minY;
              const cx = (minX + maxX) / 2;
              const cy = minY + faceH * 0.42;
              const side = Math.min(Math.max(faceW * 2.15, faceH * 2.15, Math.min(w, h) * 0.45), Math.min(w, h));
              const sx = Math.max(0, Math.min(w - side, cx - side / 2));
              const sy = Math.max(0, Math.min(h - side, cy - side / 2));
              return { sx, sy, sSize: side };
            }
          }
        } catch (_) {}
      }

      const side = Math.min(w, h);
      const sx = Math.max(0, (w - side) / 2);
      const sy = h > w ? Math.max(0, Math.min(h - side, h * 0.14)) : Math.max(0, (h - side) / 2);
      return { sx, sy, sSize: side };
    }

    async function cropFaceFocusedDp(imgEl, outSize = 180) {
      const canvas = document.createElement('canvas');
      canvas.width = outSize;
      canvas.height = outSize;
      const ctx = canvas.getContext('2d');
      const rect = await detectFaceCropRect(imgEl);
      if (rect) {
        ctx.drawImage(imgEl, rect.sx, rect.sy, rect.sSize, rect.sSize, 0, 0, outSize, outSize);
      } else {
        const w = imgEl.naturalWidth || outSize;
        const h = imgEl.naturalHeight || outSize;
        const side = Math.min(w, h);
        ctx.drawImage(imgEl, (w - side) / 2, (h - side) / 2, side, side, 0, 0, outSize, outSize);
      }
      return canvas.toDataURL('image/jpeg', 0.78);
    }

    function triggerImagePicker(inputId) {
      const el = document.getElementById(inputId);
      if (el) {
        el.value = '';
        el.click();
      }
    }

    async function handleDpPicked(event, uploadImmediately) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = async () => {
          const compressed = await cropFaceFocusedDp(img, 180);
          pendingAvatarData = compressed;

          if (uploadImmediately && me?._id) {
            refreshHeader();
            showToast('Face focus DP updating...');
            try {
              const res = await fetch('/api/profile/avatar', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: me._id, avatar: compressed })
              });
              const data = await res.json();
              if (data.success) {
                me = data.user;
                localStorage.setItem(CACHED_USER_KEY, JSON.stringify(me));
                refreshHeader();
                loadProfileSummary();
                showToast('DP updated');
              }
            } catch (_) {}
          } else {
            document.getElementById('headerDpBox').innerHTML = renderAvatarHtml(compressed, document.getElementById('inpName').value || 'P');
            showToast('Face focused DP ready');
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }

    function startLocalSpeakerMonitor() {
      if (speakerLevelPollTimer) clearInterval(speakerLevelPollTimer);
      speakerLevelPollTimer = setInterval(() => {
        if (!me || !currentRoomId || !activeRoomOpened || !amISeatedInCurrentRoom()) {
          if (lastBroadcastSpeaking && me?._id) {
            lastBroadcastSpeaking = false;
            socket.emit('room:speaking', { roomId: currentRoomId, userId: me._id, speaking: false });
          }
          return;
        }
        let vol = 0;
        if (agoraLocalAudioTrack && micEnabled) {
          try {
            vol = Number(agoraLocalAudioTrack.getVolumeLevel() || 0);
          } catch (_) {
            vol = 0;
          }
        }
        const isSpeakingNow = Boolean(micEnabled && vol > 0.09);
        if (isSpeakingNow !== lastBroadcastSpeaking) {
          lastBroadcastSpeaking = isSpeakingNow;
          socket.emit('room:speaking', {
            roomId: currentRoomId,
            userId: me._id,
            speaking: isSpeakingNow
          });
        }
      }, 280);
    }

    function stopLocalSpeakerMonitor() {
      if (speakerLevelPollTimer) {
        clearInterval(speakerLevelPollTimer);
        speakerLevelPollTimer = null;
      }
      if (lastBroadcastSpeaking && me?._id && currentRoomId) {
        lastBroadcastSpeaking = false;
        socket.emit('room:speaking', { roomId: currentRoomId, userId: me._id, speaking: false });
      }
    }

    function sanitizeAgoraChannelName(rawChannel) {
      const clean = String(rawChannel || 'pankhi_room').replace(/[^a-zA-Z0-9_]/g, '_');
      return clean.slice(0, 60) || 'pankhi_room';
    }

    async function fetchAgoraTokenForChannel(chName) {
      try {
        const res = await fetch('/api/agora/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ channel: chName, uid: 0 })
        });
        const data = await res.json();
        return {
          appId: data?.appId || agoraAppId || DEFAULT_AGORA_APP_ID,
          channelName: data?.channelName || chName,
          token: data?.token || null
        };
      } catch (_) {
        return {
          appId: agoraAppId || DEFAULT_AGORA_APP_ID,
          channelName: chName,
          token: null
        };
      }
    }

    function stopAndClearRemoteAudioTracks() {
      remoteAudioTracksMap.forEach((tr) => {
        try { tr.stop(); } catch (_) {}
      });
      remoteAudioTracksMap.clear();
    }

    async function ensureAgoraClient() {
      if (typeof AgoraRTC === 'undefined') {
        showToast('Agora SDK failed to load');
        return null;
      }
      if (!agoraClient) {
        AgoraRTC.setLogLevel(3);
        agoraClient = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
        try {
          agoraClient.enableAudioVolumeIndicator();
        } catch (_) {}

        agoraClient.on('user-published', async (user, mediaType) => {
          if (!agoraClient) return;
          if (activeAgoraChannel && activeAgoraChannel.startsWith('audio_') && !amISeatedInCurrentRoom()) {
            return;
          }
          try {
            await agoraClient.subscribe(user, mediaType);
            if (mediaType === 'audio' && user.audioTrack) {
              const uidKey = String(user.uid || '');
              const prevTrack = remoteAudioTracksMap.get(uidKey);
              if (prevTrack && prevTrack !== user.audioTrack) {
                try { prevTrack.stop(); } catch (_) {}
              }
              remoteAudioTracksMap.set(uidKey, user.audioTrack);
              user.audioTrack.play();
              setDiag('Agora Audio: PLAYING ✅');
            }
          } catch (_) {}
        });

        agoraClient.on('user-unpublished', (user, mediaType) => {
          if (mediaType === 'audio') {
            const uidKey = String(user.uid || '');
            const prevTrack = remoteAudioTracksMap.get(uidKey);
            if (prevTrack) {
              try { prevTrack.stop(); } catch (_) {}
              remoteAudioTracksMap.delete(uidKey);
            }
            if (user.audioTrack) {
              try { user.audioTrack.stop(); } catch (_) {}
            }
          }
        });
      }
      return agoraClient;
    }

    async function joinAudioChannel(channel) {
      if (!channel) return false;
      if (channel.startsWith('audio_') && !amISeatedInCurrentRoom()) return false;

      const chName = sanitizeAgoraChannelName(channel);
      if (joiningAgoraChannel === chName) return true;
      if (activeAgoraChannel === chName && agoraLocalAudioTrack) {
        try { await agoraLocalAudioTrack.setMuted(!micEnabled); } catch (_) {}
        return true;
      }

      joiningAgoraChannel = chName;
      try {
        const client = await ensureAgoraClient();
        if (!client) return false;

        if (activeAgoraChannel) {
          await leaveAudioChannel();
        }

        setDiag('Agora: getting token...');
        const tokenInfo = await fetchAgoraTokenForChannel(chName);
        agoraAppId = tokenInfo.appId;

        setDiag('Agora: joining...');
        await client.join(tokenInfo.appId, tokenInfo.channelName, tokenInfo.token, null);

        if (!agoraLocalAudioTrack) {
          agoraLocalAudioTrack = await AgoraRTC.createMicrophoneAudioTrack({
            AEC: true,
            ANS: true,
            AGC: true,
            encoderConfig: 'speech_low_quality'
          });
        }
        await agoraLocalAudioTrack.setMuted(!micEnabled);
        await client.publish([agoraLocalAudioTrack]);

        activeAgoraChannel = tokenInfo.channelName;
        startLocalSpeakerMonitor();
        setAudioBadge(micEnabled ? 'Mic Live' : 'Mic Muted', true);
        setDiag('Agora: CONNECTED ✅');
        return true;
      } catch (err) {
        setDiag('Agora err: ' + (err?.code || err?.message || 'join failed'));
        showToast('Audio join failed');
        return false;
      } finally {
        if (joiningAgoraChannel === chName) {
          joiningAgoraChannel = null;
        }
      }
    }

    async function leaveAudioChannel() {
      stopLocalSpeakerMonitor();
      stopAndClearRemoteAudioTracks();
      joiningAgoraChannel = null;
      activeAgoraChannel = null;
      try {
        if (agoraLocalAudioTrack) {
          agoraLocalAudioTrack.stop();
          agoraLocalAudioTrack.close();
          agoraLocalAudioTrack = null;
        }
      } catch (_) {}
      try {
        if (agoraClient && agoraClient.connectionState !== 'DISCONNECTED') {
          await agoraClient.leave();
        }
      } catch (_) {}
      setAudioBadge('Mic Off', false);
      setDiag('Agora RTC: Ready');
    }

    window.addEventListener('pagehide', () => {
      if (me?._id && navigator.sendBeacon) {
        navigator.sendBeacon('/api/auth/logout', new Blob([JSON.stringify({ userId: me._id })], { type: 'application/json' }));
      }
    });

    function playRingTonePulse() {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, ctx.currentTime);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        setTimeout(() => {
          osc.stop();
          ctx.close().catch(() => {});
        }, 420);
      } catch (_) {}
    }

    function stopRingingTimers() {
      if (ringToneTimer) clearInterval(ringToneTimer);
      if (ringTimeoutTimer) clearTimeout(ringTimeoutTimer);
      ringToneTimer = null;
      ringTimeoutTimer = null;
    }

    function startFullCallTimer() {
      if (callDurationTimer) clearInterval(callDurationTimer);
      callConnectedAt = Date.now();
      const timerEl = document.getElementById('fullCallTimerText');
      if (timerEl) timerEl.textContent = '00:00';
      callDurationTimer = setInterval(() => {
        if (!callConnectedAt) return;
        const sec = Math.max(0, Math.floor((Date.now() - callConnectedAt) / 1000));
        const formatted = formatMinSec(sec);
        if (timerEl) timerEl.textContent = formatted;
        const statusEl = document.getElementById('fullCallStatusLabel');
        if (statusEl) statusEl.textContent = formatted;
      }, 1000);
    }

    function stopFullCallTimer() {
      if (callDurationTimer) clearInterval(callDurationTimer);
      callDurationTimer = null;
      callConnectedAt = 0;
    }

    function openFullCallOverlay({ peerName, peerAvatar, statusText, isConnected }) {
      document.getElementById('fullCallOverlay').classList.remove('hidden');
      document.getElementById('fullCallModeBadge').textContent = '📞 AGORA LIVE CALL';
      document.getElementById('fullCallPeerName').textContent = peerName || 'User';
      document.getElementById('fullCallStatusLabel').textContent = statusText || 'Ringing...';
      document.getElementById('fullCallAvatarBox').innerHTML = renderAvatarHtml(peerAvatar, peerName);

      micEnabled = true;
      const micBtn = document.getElementById('fullCallMicBtn');
      if (micBtn) {
        micBtn.textContent = '🎤';
        micBtn.classList.remove('muted');
      }
      if (isConnected) {
        startFullCallTimer();
      } else {
        stopFullCallTimer();
        document.getElementById('fullCallTimerText').textContent = statusText || 'Ringing...';
      }
    }

    function closeFullCallOverlay() {
      stopFullCallTimer();
      document.getElementById('fullCallOverlay').classList.add('hidden');
    }

    async function toggleCallMic() {
      micEnabled = !micEnabled;
      const micBtn = document.getElementById('fullCallMicBtn');
      if (micBtn) {
        micBtn.textContent = micEnabled ? '🎤' : '🔇';
        micBtn.classList.toggle('muted', !micEnabled);
      }
      if (agoraLocalAudioTrack) {
        try { await agoraLocalAudioTrack.setMuted(!micEnabled); } catch (_) {}
      }
    }

    function showIncomingRingModal(data) {
      incomingCallData = data;
      document.getElementById('ringCallKindText').textContent = '📞 INCOMING AUDIO CALL';
      document.getElementById('ringCallerAvatar').innerHTML = renderAvatarHtml(data.callerAvatar, data.callerName);
      document.getElementById('ringCallerName').textContent = data.callerName || 'User';
      document.getElementById('ringSubText').textContent = 'Ringing...';
      document.getElementById('incomingCallModal').classList.remove('hidden');

      stopRingingTimers();
      playRingTonePulse();
      ringToneTimer = setInterval(playRingTonePulse, 1700);
      ringTimeoutTimer = setTimeout(() => {
        if (incomingCallData) {
          declineIncomingCall();
        }
      }, 30000);
    }

    function hideIncomingRingModal() {
      stopRingingTimers();
      incomingCallData = null;
      document.getElementById('incomingCallModal').classList.add('hidden');
    }

    async function acceptIncomingCall() {
      if (!incomingCallData || !me) return;
      const callObj = { ...incomingCallData };
      hideIncomingRingModal();

      activeCallSession = {
        callKey: callObj.callKey,
        peerUserId: callObj.callerId,
        peerName: callObj.callerName,
        peerAvatar: callObj.callerAvatar || '',
        callType: 'voice'
      };

      openFullCallOverlay({
        peerName: callObj.callerName,
        peerAvatar: callObj.callerAvatar || '',
        statusText: 'Connecting...',
        isConnected: false
      });

      const okMic = await joinAudioChannel(callObj.callKey);
      if (okMic) {
        socket.emit('call:accept', {
          callKey: callObj.callKey,
          callerId: callObj.callerId,
          calleeId: me._id,
          callType: 'voice'
        });
      }
    }

    function declineIncomingCall() {
      if (!incomingCallData || !me) return;
      const callObj = { ...incomingCallData };
      hideIncomingRingModal();
      socket.emit('call:decline', {
        callKey: callObj.callKey,
        callerId: callObj.callerId,
        calleeId: me._id
      });
    }

    async function billCallMinuteTick(callerId, calleeId, callType) {
      try {
        const res = await fetch('/api/call/minute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ callerId, calleeId, callType })
        });
        const data = await res.json();
        if (!data.success && data.reason === 'LOW_COINS') {
          hangupPrivateCall();
          openScreen('wallet');
          return false;
        }
        if (data.success && !data.freeMode && me) {
          if (me.gender === 'male' && typeof data.coins === 'number') {
            me.coins = data.coins;
            refreshHeader();
          } else if (me.gender === 'female' && typeof data.earnedCoins === 'number') {
            me.earnedCoins = data.earnedCoins;
            refreshHeader();
          }
        }
        return true;
      } catch (_) {
        return true;
      }
    }

    async function initiatePrivateCall(callType) {
      if (!me || !activeDmPartner) return;
      const type = 'voice';
      const neededCoins = 4;

      if (!freeMode && me.gender === 'male' && (me.coins || 0) < neededCoins) {
        return openScreen('wallet');
      }

      const callKey = getPairChannel(me._id, activeDmPartner._id);
      activeCallSession = {
        callKey,
        peerUserId: String(activeDmPartner._id),
        peerName: activeDmPartner.name,
        peerAvatar: activeDmPartner.avatar || '',
        callType: type
      };

      openFullCallOverlay({
        peerName: activeDmPartner.name,
        peerAvatar: activeDmPartner.avatar || '',
        statusText: 'Ringing...',
        isConnected: false
      });

      stopRingingTimers();
      playRingTonePulse();
      ringToneTimer = setInterval(playRingTonePulse, 1800);

      socket.emit('call:invite', {
        callerId: me._id,
        calleeId: activeDmPartner._id,
        callType: type
      });

      const okFirst = await billCallMinuteTick(me._id, activeDmPartner._id, type);
      if (!okFirst) return;

      if (callBillingTimer) clearInterval(callBillingTimer);
      callBillingTimer = setInterval(() => {
        if (!activeCallSession) return;
        billCallMinuteTick(me._id, activeDmPartner._id, type);
      }, 60000);
    }

    async function hangupPrivateCall() {
      stopRingingTimers();
      if (callBillingTimer) {
        clearInterval(callBillingTimer);
        callBillingTimer = null;
      }
      if (activeCallSession) {
        socket.emit('call:end', {
          callKey: activeCallSession.callKey,
          peerUserId: activeCallSession.peerUserId
        });
        activeCallSession = null;
      }
      await leaveAudioChannel();
      closeFullCallOverlay();
    }

    async function runAutoFemaleVoiceTest() {
      const statusEl = document.getElementById('voiceTestStatus');
      const btn = document.getElementById('runVoiceTestBtn');
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        statusEl.textContent = 'Mic Not Supported';
        return;
      }

      try {
        btn.disabled = true;
        statusEl.style.color = '#5eead4';
        statusEl.textContent = '3s...';

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioCtx();
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 2048;
        src.connect(analyser);

        const buf = new Float32Array(analyser.fftSize);
        const pitches = [];
        let voicedFrames = 0;

        const estimatePitch = (samples, sampleRate) => {
          let rms = 0;
          for (let i = 0; i < samples.length; i++) rms += samples[i] * samples[i];
          rms = Math.sqrt(rms / samples.length);
          if (rms < 0.015) return -1;

          let bestOffset = -1;
          let bestCorr = 0;
          const minOffset = Math.floor(sampleRate / 340);
          const maxOffset = Math.floor(sampleRate / 75);

          for (let offset = minOffset; offset <= maxOffset; offset++) {
            let corr = 0;
            for (let i = 0; i < samples.length - offset; i++) {
              corr += samples[i] * samples[i + offset];
            }
            if (corr > bestCorr) {
              bestCorr = corr;
              bestOffset = offset;
            }
          }
          if (bestOffset > 0 && bestCorr > 0.01) return sampleRate / bestOffset;
          return -1;
        };

        const sampleInterval = setInterval(() => {
          analyser.getFloatTimeDomainData(buf);
          const p = estimatePitch(buf, ctx.sampleRate);
          if (p > 75 && p < 340) {
            voicedFrames++;
            pitches.push(p);
          }
        }, 80);

        await new Promise((r) => setTimeout(r, 3200));
        clearInterval(sampleInterval);
        stream.getTracks().forEach((t) => t.stop());
        await ctx.close();
        btn.disabled = false;

        if (voicedFrames < 5 || pitches.length < 4) {
          femaleVoiceVerified = false;
          statusEl.style.color = '#fca5a5';
          statusEl.textContent = 'Failed';
          return;
        }

        pitches.sort((a, b) => a - b);
        const medianPitch = pitches[Math.floor(pitches.length / 2)];
        femaleVoiceScore = Math.round(medianPitch);

        if (medianPitch >= 165) {
          femaleVoiceVerified = true;
          statusEl.style.color = '#86efac';
          statusEl.textContent = `OK (${femaleVoiceScore} Hz)`;
        } else {
          femaleVoiceVerified = false;
          statusEl.style.color = '#fca5a5';
          statusEl.textContent = `Failed (${femaleVoiceScore} Hz)`;
        }
      } catch (_) {
        btn.disabled = false;
        statusEl.style.color = '#fca5a5';
        statusEl.textContent = 'Mic Denied';
      }
    }

    function pickGender(g) {
      chosenGender = g;
      document.getElementById('btnMale').classList.toggle('selected', g === 'male');
      document.getElementById('btnFemale').classList.toggle('selected', g === 'female');
      document.getElementById('femaleVoiceVerifyBox').classList.toggle('hidden', g !== 'female');
    }

    function selectPack(packId) {
      selectedPackId = packId;
      renderPacksUI();
    }

    function copyTextToClipboard(val, label) {
      if (!val) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).then(() => showToast(`${label} copied`)).catch(() => showToast(val));
      } else {
        const tmp = document.createElement('input');
        tmp.value = val;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand('copy');
        document.body.removeChild(tmp);
        showToast(`${label} copied`);
      }
    }

    function copyAdminUpi(slot = 1) {
      const upi = slot === 2
        ? String(appConfig.adminUpiId2 || '').trim()
        : String(appConfig.adminUpiId || '').trim();
      if (!upi) return;
      copyTextToClipboard(upi, `UPI #${slot}`);
    }

    function copyApkDownloadLink() {
      copyTextToClipboard(DIRECT_APK_URL, 'Link');
    }

    function shareCurrentRoomLink() {
      if (!currentRoomId) return;
      const link = `${window.location.origin}/?room=${encodeURIComponent(currentRoomId)}`;
      copyTextToClipboard(link, 'Room');
    }

    function renderPacksUI() {
      const box = document.getElementById('packsListBox');
      const upi1El = document.getElementById('displayAdminUpiText');
      const upi2Row = document.getElementById('upi2DisplayRow');
      const upi2El = document.getElementById('displayAdminUpi2Text');
      const qrGrid = document.getElementById('qrDisplayGrid');

      if (upi1El) {
        upi1El.textContent = appConfig.adminUpiId ? appConfig.adminUpiId : '—';
      }
      if (upi2Row && upi2El) {
        const u2 = String(appConfig.adminUpiId2 || '').trim();
        upi2Row.classList.toggle('hidden', !u2);
        upi2El.textContent = u2 || '—';
      }

      if (qrGrid) {
        const q1 = String(appConfig.adminQrImage || '').trim();
        const q2 = String(appConfig.adminQrImage2 || '').trim();
        const cards = [];
        if (q1) {
          cards.push(`
            <div class="qr-card">
              <div style="font-size:11px; font-weight:800; color:#5eead4;">QR Code #1</div>
              <img src="${q1}" alt="QR 1" />
              ${appConfig.adminUpiId ? `<button type="button" class="pill-btn live-pulse" onclick="copyAdminUpi(1)">Copy UPI 1</button>` : ''}
            </div>
          `);
        }
        if (q2) {
          cards.push(`
            <div class="qr-card">
              <div style="font-size:11px; font-weight:800; color:#5eead4;">QR Code #2</div>
              <img src="${q2}" alt="QR 2" />
              ${appConfig.adminUpiId2 ? `<button type="button" class="pill-btn live-pulse" onclick="copyAdminUpi(2)">Copy UPI 2</button>` : ''}
            </div>
          `);
        }
        qrGrid.classList.toggle('hidden', cards.length === 0);
        qrGrid.innerHTML = cards.join('');
      }

      if (!box) return;
      const packs = appConfig.packs || FALLBACK_PACKS;
      box.innerHTML = packs.map((p) => {
        const isSel = p.id === selectedPackId;
        return `
          <div class="pack-item ${isSel ? 'selected-pack' : ''}" onclick="selectPack('${p.id}')" style="cursor:pointer;">
            <div>
              <div style="font-weight:900; font-size:14px;">${p.coins} Coins <span style="font-size:10px; color:#fcd34d;">${p.tag || ''}</span></div>
              <div style="font-size:11px; color:var(--muted);">₹${p.rupees}</div>
            </div>
            <button type="button" class="pill-btn ${isSel ? 'live-pulse' : ''}">₹${p.rupees}</button>
          </div>
        `;
      }).join('');
    }

    async function fetchPublicConfig() {
      try {
        const res = await fetch('/api/config');
        const data = await res.json();
        if (data.success) {
          if (data.appVersion) await checkAndApplyAutoUpdate(data.appVersion);
          if (data.agoraAppId) agoraAppId = data.agoraAppId;
          appConfig = data;
          freeMode = Boolean(data.freeMode);
          renderPacksUI();
          const wa = String(data.whatsappNumber || '919756790689').replace(/\D/g, '');
          const waUrl = `https://wa.me/${wa}?text=${encodeURIComponent('Hello, I need help on Pankhi app.')}`;
          document.getElementById('signupWaLink').href = waUrl;
          document.getElementById('insideWaLink').href = waUrl;
        }
      } catch (_) {}
    }

    function startPresenceHeartbeat() {
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      heartbeatTimer = setInterval(async () => {
        if (!me?._id) return;
        try {
          const res = await fetch('/api/presence/ping', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: me._id })
          });
          const data = await res.json();
          if (data.success && me) {
            if (data.appVersion) await checkAndApplyAutoUpdate(data.appVersion);
            if (data.agoraAppId) agoraAppId = data.agoraAppId;
            me.coins = data.coins;
            me.earnedCoins = data.earnedCoins;
            me.giftsSentCount = data.giftsSentCount;
            me.giftsReceivedCount = data.giftsReceivedCount;
            me.giftCountsReceived = data.giftCountsReceived || me.giftCountsReceived;
            me.referredCount = data.referredCount;
            me.isRj = Boolean(data.isRj);
            try { localStorage.setItem(CACHED_USER_KEY, JSON.stringify(me)); } catch (_) {}
            refreshHeader();
            syncCreateRoomButtonVisibility();
          }
        } catch (_) {}
      }, 12000);
    }

    function startRoomClock() {
      if (roomClockTimer) clearInterval(roomClockTimer);
      roomClockTimer = setInterval(() => {
        if (me && activeRoomOpened && !document.getElementById('screenRoom').classList.contains('hidden')) {
          drawRoomTimersOnly();
        }
      }, 1000);
    }

    function drawRoomTimersOnly() {
      document.querySelectorAll('[data-joined-at]').forEach((el) => {
        const ts = Number(el.getAttribute('data-joined-at') || 0);
        if (ts) el.textContent = `⏱️ ${formatStayTimer(ts)}`;
      });
    }

    function refreshHeader() {
      if (!me) return;
      const dpToShow = pendingAvatarData || me.avatar || '';
      document.getElementById('headerDpBox').innerHTML = renderAvatarHtml(dpToShow, me.name);
      document.getElementById('logoutBtn').classList.remove('hidden');

      const refInp = document.getElementById('myReferralLinkField');
      if (refInp) {
        refInp.value = DIRECT_APK_URL;
      }
      const refCntEl = document.getElementById('referredCountDisplay');
      if (refCntEl) refCntEl.textContent = `${me.referredCount || 0}`;

      const badge = document.getElementById('walletBadge');
      if (me.gender === 'male') {
        badge.textContent = `🪙 ${me.coins || 0}`;
        document.getElementById('maleDepositPanel').classList.remove('hidden');
        document.getElementById('femaleWithdrawPanel').classList.add('hidden');
      } else {
        const ec = me.earnedCoins || 0;
        badge.textContent = `🪙 ${ec}`;
        document.getElementById('maleDepositPanel').classList.add('hidden');
        document.getElementById('femaleWithdrawPanel').classList.remove('hidden');
        document.getElementById('femaleEarnedCoinsText').textContent = `${ec}`;
        document.getElementById('femaleEarnedRupeesText').textContent = `₹${(ec / 2).toFixed(2)}`;
        if (me.upiId) document.getElementById('upiField').value = me.upiId;
      }
      document.getElementById('userSubline').textContent = `${me.name}${me.isRj ? ' • RJ' : ''}`;
    }

    function showDeviceLockAlert(msgText, waNum) {
      const box = document.getElementById('deviceLockBox');
      const msgEl = document.getElementById('deviceLockMsg');
      const actEl = document.getElementById('adminContactAction');
      box.classList.remove('hidden');
      msgEl.textContent = msgText;

      const cleanNum = String(waNum || appConfig.whatsappNumber || '919756790689').replace(/\D/g, '');
      actEl.innerHTML = `
        <a class="pill-btn live-pulse" target="_blank" href="https://wa.me/${cleanNum}?text=Hello%2C%20I%20need%20help%20on%20Pankhi%20app.">💬 WhatsApp</a>
      `;
    }

    async function completeLoginSuccess(userData, isFreeMode, isNewSignup) {
      me = userData;
      freeMode = Boolean(isFreeMode);
      try { localStorage.setItem(CACHED_USER_KEY, JSON.stringify(me)); } catch (_) {}

      if (userData.preferredLanguage) {
        applyLanguage(userData.preferredLanguage);
      } else {
        applyLanguage(currentAppLang);
      }

      socket.emit('user:online', { userId: me._id });
      startPresenceHeartbeat();
      startRoomClock();
      startMusicTicker();
      fetchCheckinStatus();

      document.getElementById('loginPanel').classList.add('hidden');
      document.getElementById('dockBar').style.display = 'flex';

      refreshHeader();
      renderPacksUI();
      syncCreateRoomButtonVisibility();

      if (incomingRoomParam && !(isNormalMobileBrowser && !isSecretAdminUrl)) {
        activeRoomOpened = true;
        resetRoomClientState(incomingRoomParam);
        document.getElementById('roomLobbyContainer').classList.add('hidden');
        document.getElementById('activeRoomStagePanel').classList.remove('hidden');
        socket.emit('room:join', { roomId: currentRoomId, userId: me._id });
      } else {
        activeRoomOpened = false;
        resetRoomClientState('');
        document.getElementById('roomLobbyContainer').classList.remove('hidden');
        document.getElementById('voiceRoomsSection').classList.add('hidden');
        document.getElementById('activeRoomStagePanel').classList.add('hidden');
      }

      openScreen(isSecretAdminUrl ? 'admin' : 'room');

      if (isNewSignup) {
        renderLanguageGrids();
        document.getElementById('postSignupLangModal').classList.remove('hidden');
      }

      fetchSocialPeople();
      loadProfileSummary();
      if (me.gender === 'male') loadMaleRecharges();
      if (me.gender === 'female') loadFemaleWithdrawals();
    }

    async function startSession() {
      const name = document.getElementById('inpName').value.trim();
      const rawPhone = document.getElementById('inpPhone').value.trim();
      const phone = normalizeClientPhone(rawPhone) || rawPhone;
      const password = document.getElementById('inpPassword').value.trim();

      if (!phone || password.length < 4) {
        return showToast('4+ chars password required');
      }

      const isNewSignupAttempt = Boolean(name);
      if (isNewSignupAttempt && appConfig.otpRequiredForSignup !== false) {
        if (!otpVerifiedPhone || otpVerifiedPhone !== phone) {
          setOtpStatus('नए साइन-अप के लिए पहले OTP भेजें और Verify करें', 'err');
          return showToast('OTP verify required');
        }
      }

      if (chosenGender === 'female' && !femaleVoiceVerified) {
        return showToast('Voice check required');
      }

      document.getElementById('deviceLockBox').classList.add('hidden');

      try {
        const res = await fetch('/api/auth/enter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            phone,
            password,
            gender: chosenGender,
            avatar: pendingAvatarData,
            preferredLanguage: currentAppLang,
            deviceId: myDeviceId,
            voiceVerified: femaleVoiceVerified,
            voiceScore: femaleVoiceScore,
            referredBy: activeReferrerId
          })
        });
        const data = await res.json();

        if (!data.success) {
          if (data.blockedByDevice) {
            showDeviceLockAlert(data.error, data.whatsappNumber);
            return;
          }
          if (data.otpRequired) {
            setOtpStatus(data.error, 'err');
          }
          return showToast(data.error || 'Error');
        }

        const isNewAccount = !localStorage.getItem(SESSION_KEY) && Boolean(name);
        localStorage.setItem(SESSION_KEY, JSON.stringify({ phone, password }));
        await completeLoginSuccess(data.user, data.freeMode, isNewAccount);
      } catch (_) {
        showToast('Network error');
      }
    }

    async function tryAutoLoginOnLoad() {
      try {
        const raw = localStorage.getItem(SESSION_KEY);
        const cachedRaw = localStorage.getItem(CACHED_USER_KEY);
        if (!raw && !cachedRaw) return;

        if (cachedRaw) {
          try {
            const cachedUser = JSON.parse(cachedRaw);
            if (cachedUser && cachedUser._id) {
              await completeLoginSuccess(cachedUser, freeMode, false);
            }
          } catch (_) {}
        }

        if (!raw) return;
        const saved = JSON.parse(raw);
        if (!saved?.phone || !saved?.password) return;

        const res = await fetch('/api/auth/enter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: saved.phone,
            password: saved.password,
            deviceId: myDeviceId
          })
        });
        const data = await res.json();
        if (data.success && data.user) {
          await completeLoginSuccess(data.user, data.freeMode, false);
        } else if (data.blockedByDevice) {
          localStorage.removeItem(SESSION_KEY);
          localStorage.removeItem(CACHED_USER_KEY);
          await logoutUser();
          showDeviceLockAlert(data.error, data.whatsappNumber);
        }
      } catch (_) {}
    }

    async function logoutUser() {
      await hangupPrivateCall();
      stopAllBillingTimers();
      await leaveAudioChannel();
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (roomClockTimer) clearInterval(roomClockTimer);
      if (musicTickerTimer) clearInterval(musicTickerTimer);
      const oldId = me?._id;
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(CACHED_USER_KEY);
      me = null;
      activeRoomOpened = false;
      resetRoomClientState('');
      document.getElementById('logoutBtn').classList.add('hidden');
      document.getElementById('dockBar').style.display = 'none';
      ['screenRoom', 'screenPeople', 'screenWallet', 'screenProfile'].forEach((id) => {
        document.getElementById(id).classList.add('hidden');
      });
      document.getElementById('loginPanel').classList.remove('hidden');
      document.getElementById('userSubline').textContent = 'Live Audio Club';
      document.getElementById('walletBadge').textContent = '20 FREE';
      if (oldId) {
        fetch('/api/auth/logout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: oldId })
        }).catch(() => {});
      }
    }

    function openScreen(name) {
      if (name === 'admin' && !isSecretAdminUrl) {
        name = 'room';
      }
      ['room', 'people', 'wallet', 'profile', 'admin'].forEach((s) => {
        const cap = s[0].toUpperCase() + s.slice(1);
        const scr = document.getElementById('screen' + cap);
        const dck = document.getElementById('dock' + cap);
        if (scr) scr.classList.toggle('hidden', s !== name);
        if (dck) dck.classList.toggle('active', s === name);
      });
      if (name === 'people') fetchSocialPeople();
      if (name === 'profile') loadProfileSummary();
      if (name === 'room' && me?._id && !activeRoomOpened) {
        fetchCheckinStatus();
      }
      if (name === 'wallet') {
        renderPacksUI();
        if (me?.gender === 'male') loadMaleRecharges();
        if (me?.gender === 'female') loadFemaleWithdrawals();
      }
    }

    async function loadProfileSummary() {
      if (!me?._id) return;
      try {
        const res = await fetch('/api/profile/summary?userId=' + encodeURIComponent(me._id));
        const data = await res.json();
        if (!data.success) return;
        const u = data.user;
        document.getElementById('profilePageDp').innerHTML = renderAvatarHtml(u.avatar, u.name);
        document.getElementById('profilePageName').textContent = u.name;
        document.getElementById('profilePagePhone').textContent = u.phone;
        document.getElementById('profileRoleBadge').textContent = u.isRj ? 'RJ' : (u.gender === 'female' ? 'Host' : 'Member');

        const fwers = data.followersList || [];
        const frnds = data.friendsList || [];
        document.getElementById('profileFollowersCount').textContent = `${fwers.length}`;
        document.getElementById('profileFriendsCount').textContent = `${frnds.length}`;
        const gStatsEl = document.getElementById('profileGiftsStats');
        if (gStatsEl) {
          gStatsEl.textContent = `Sent ${u.giftsSentCount || 0} / Rec ${u.giftsReceivedCount || 0}`;
        }
        const myBreakEl = document.getElementById('myProfileGiftBreakdownGrid');
        if (myBreakEl) {
          myBreakEl.innerHTML = renderGiftBreakdownHtml(u.giftCountsReceived || {});
        }

        document.getElementById('profileFriendsList').innerHTML = !frnds.length
          ? '<div style="font-size:12px; color:var(--muted);">—</div>'
          : frnds.map((p) => `
            <div class="person-card" style="cursor:pointer;">
              <div style="display:flex; align-items:center; gap:9px;" onclick='openDmWith(${JSON.stringify(p)})'>
                <div class="mini-avatar" style="width:34px;height:34px;font-size:13px;" onclick='event.stopPropagation(); openUserProfileModal("${p._id}")'>${renderAvatarHtml(p.avatar, p.name)}</div>
                <div>
                  <div style="font-weight:800; font-size:13px;">${p.name}</div>
                  <span class="friend-badge">🤝 Friend</span>
                </div>
              </div>
              <span class="status-dot ${p.isOnline ? 'status-online' : 'status-offline'}">${p.isOnline ? 'Online' : 'Offline'}</span>
            </div>
          `).join('');
      } catch (_) {}
    }

    function stopAllBillingTimers() {
      if (seatBillingTimer) clearInterval(seatBillingTimer);
      if (hostBillingTimer) clearInterval(hostBillingTimer);
      seatBillingTimer = null;
      hostBillingTimer = null;
    }

    async function chargeMaleSeatMinute() {
      if (!me || me.gender !== 'male' || !currentRoomId || !amISeatedInCurrentRoom()) return true;
      try {
        const res = await fetch('/api/billing/seat-minute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: me._id, roomId: currentRoomId })
        });
        const data = await res.json();
        if (!data.success && data.reason === 'LOW_COINS') {
          stopAllBillingTimers();
          await leaveAudioChannel();
          openScreen('wallet');
          return false;
        }
        if (data.success && !data.freeMode && typeof data.coins === 'number') {
          me.coins = data.coins;
          refreshHeader();
        }
        return true;
      } catch (_) {
        return true;
      }
    }

    function startMaleSeatBilling() {
      if (seatBillingTimer) clearInterval(seatBillingTimer);
      chargeMaleSeatMinute();
      seatBillingTimer = setInterval(chargeMaleSeatMinute, 60000);
    }

    async function creditFemaleHostMinute() {
      if (!me || me.gender !== 'female' || !currentRoomId || !amIHostInCurrentRoom()) return;
      try {
        const res = await fetch('/api/billing/host-minute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: me._id, roomId: currentRoomId })
        });
        const data = await res.json();
        if (data.success && !data.freeMode && typeof data.earnedCoins === 'number') {
          me.earnedCoins = data.earnedCoins;
          refreshHeader();
        }
      } catch (_) {}
    }

    function startFemaleHostBilling() {
      if (hostBillingTimer) clearInterval(hostBillingTimer);
      hostBillingTimer = setInterval(creditFemaleHostMinute, 60000);
    }

    function renderLiveRoomsList() {
      const box = document.getElementById('liveRoomsList');
      const countEl = document.getElementById('activeRoomsCount');
      if (!box) return;

      const filtered = (roomsList || []).filter((r) => {
        const rType = r.roomType === 'voice' ? 'friend_making' : (r.roomType || 'friend_making');
        if (currentHubTab === 'rj') return rType === 'rj';
        if (rType === 'rj') return false;
        if (roomCategoryFilter !== 'all') return rType === roomCategoryFilter;
        return true;
      });

      if (countEl) countEl.textContent = `${filtered.length}`;

      if (!filtered.length) {
        box.innerHTML = `<div class="empty-room-notice">${t('noRoomsWaitMsg')}</div>`;
        return;
      }

      box.innerHTML = filtered.map((r) => {
        const isCur = activeRoomOpened && r.roomId === currentRoomId;
        const ownerBadge = r.ownerName || r.title;
        const typeMeta = getRoomTypeMeta(r.roomType);
        const musicTag = r.musicPlaying ? ` • 🎵 ${r.currentTrackTitle || 'Music'}` : '';
        return `
          <div class="live-room-card ${isCur ? 'current-room' : ''}" onclick="selectRoom('${r.roomId}')">
            <div>
              <div style="font-weight:900; font-size:13px;">${r.title || ownerBadge} <span class="friend-badge" style="margin-left:4px;">${typeMeta.label}</span></div>
              <div style="font-size:11px; color:var(--muted); margin-top:2px;">
                <strong style="color:#fcd34d;">${ownerBadge}</strong> • Host: ${r.hostsCount || 0}/2 • Seats: ${r.seatsCount || 0}/6${musicTag}
              </div>
            </div>
            <span class="pill-btn ${isCur ? 'live-pulse' : ''}">${isCur ? 'Inside' : 'Join'}</span>
          </div>
        `;
      }).join('');
    }

    async function selectRoom(roomId) {
      if (currentRoomId && currentRoomId !== roomId) {
        stopAllBillingTimers();
        await leaveAudioChannel();
        socket.emit('room:exit', { roomId: currentRoomId, userId: me?._id });
      }
      stopAllBillingTimers();
      await leaveAudioChannel();
      resetRoomClientState(roomId);
      activeRoomOpened = true;
      document.getElementById('roomLobbyContainer')?.classList.add('hidden');
      document.getElementById('activeRoomStagePanel').classList.remove('hidden');
      drawRoom();
      renderLiveRoomsList();
      socket.emit('room:join', { roomId, userId: me?._id });
    }

    async function exitCurrentRoom() {
      stopAllBillingTimers();
      await leaveAudioChannel();
      if (currentRoomId) {
        socket.emit('room:exit', { roomId: currentRoomId, userId: me?._id });
      }
      activeRoomOpened = false;
      resetRoomClientState('');
      document.getElementById('activeRoomStagePanel').classList.add('hidden');
      document.getElementById('roomLobbyContainer').classList.remove('hidden');
      selectHubMode(currentHubTab);
      renderLiveRoomsList();
    }

    async function createOwnRoom() {
      if (!me || !canCurrentUserCreateRoom()) return;
      const selType = document.getElementById('newRoomTypeSel')?.value || (currentHubTab === 'rj' ? 'rj' : 'friend_making');
      if (selType === 'rj' && !me.isRj) {
        return showToast('RJ Room केवल Approved RJ बना सकते हैं');
      }

      const inp = document.getElementById('newRoomTitleInp');
      const customName = inp.value.trim();
      const meta = getRoomTypeMeta(selType);
      const finalTitle = customName || `${me.name} ${meta.short}`;
      stopAllBillingTimers();
      await leaveAudioChannel();
      resetRoomClientState('');
      activeRoomOpened = true;
      document.getElementById('roomLobbyContainer')?.classList.add('hidden');
      document.getElementById('activeRoomStagePanel').classList.remove('hidden');
      socket.emit('room:create', {
        userId: me._id,
        name: me.name,
        title: finalTitle,
        roomType: selType
      });
      inp.value = '';
    }

    function requestSeatInRjRoom() {
      if (!me || !currentRoomId || me.gender === 'female') return;
      socket.emit('rj:request_seat', { roomId: currentRoomId, userId: me._id });
      showToast('Sent');
    }

    function rjAssignSeat(targetUserId) {
      if (!me || !currentRoomId || !me.isRj) return;
      socket.emit('rj:assign_seat', {
        roomId: currentRoomId,
        rjUserId: me._id,
        targetUserId
      });
    }

    function updateMicButtonUI() {
      const btn = document.getElementById('micBtn');
      if (!btn) return;
      btn.textContent = micEnabled ? '🎤 Mic On' : '🔇 Mic Muted';
      btn.classList.toggle('muted-state', !micEnabled);
    }

    async function toggleSelfMic() {
      if (!me || !amISeatedInCurrentRoom()) return;
      micEnabled = !micEnabled;
      updateMicButtonUI();
      if (agoraLocalAudioTrack) {
        try { await agoraLocalAudioTrack.setMuted(!micEnabled); } catch (_) {}
      }
      if (!micEnabled && lastBroadcastSpeaking) {
        lastBroadcastSpeaking = false;
        socket.emit('room:speaking', { roomId: currentRoomId, userId: me._id, speaking: false });
      }
      socket.emit('room:toggle_mic', {
        roomId: currentRoomId,
        actorUserId: me._id,
        targetUserId: me._id,
        micOn: micEnabled
      });
    }

    function hostToggleMemberMic(targetUserId, currentMicOn) {
      if (!me || !amIHostInCurrentRoom()) return;
      socket.emit('room:toggle_mic', {
        roomId: currentRoomId,
        actorUserId: me._id,
        targetUserId,
        micOn: !currentMicOn
      });
    }

    function hostKickMember(targetUserId) {
      if (!me || !amIHostInCurrentRoom()) return;
      socket.emit('room:kick_member', {
        roomId: currentRoomId,
        hostUserId: me._id,
        targetUserId
      });
    }

    function getAllRoomParticipants() {
      const list = [];
      (room.hostSeats || []).forEach((h, idx) => {
        if (h && h.userId) {
          list.push({
            userId: String(h.userId),
            name: h.name || `Host #${idx + 1}`,
            role: 'Host'
          });
        }
      });
      (room.seats || []).forEach((s, idx) => {
        if (s && s.userId) {
          list.push({
            userId: String(s.userId),
            name: s.name || `Seat #${idx + 1}`,
            role: `Seat #${idx + 1}`
          });
        }
      });
      return list;
    }

    function syncGiftRecipientDropdown() {
      const sel = document.getElementById('giftRecipientSelect');
      if (!sel) return;
      const participants = getAllRoomParticipants();
      if (!participants.length) {
        selectedGiftTargetId = '';
        sel.innerHTML = `<option value="">— कोई यूज़र सीट पर नहीं —</option>`;
        return;
      }

      const exists = participants.some((p) => p.userId === String(selectedGiftTargetId));
      if (!exists) {
        const other = participants.find((p) => p.userId !== String(me?._id));
        selectedGiftTargetId = other ? other.userId : participants[0].userId;
      }

      sel.innerHTML = participants.map((p) => {
        const isSelf = String(p.userId) === String(me?._id);
        const selAttr = p.userId === String(selectedGiftTargetId) ? 'selected' : '';
        return `<option value="${p.userId}" ${selAttr}>${p.name} (${p.role}${isSelf ? ' • You' : ''})</option>`;
      }).join('');
    }

    function getSeatDomElement(seatType, seatIndex, userId) {
      if (seatType === 'host' && typeof seatIndex === 'number') {
        const el = document.querySelector(`[data-host-slot="${seatIndex}"]`);
        if (el) return el;
      }
      if (seatType === 'member' && typeof seatIndex === 'number') {
        const el = document.querySelector(`[data-member-slot="${seatIndex}"]`);
        if (el) return el;
      }
      if (userId) {
        const el = document.querySelector(`[data-uid-slot="${String(userId)}"]`);
        if (el) return el;
      }
      return null;
    }

    function showRoomGiftAnnouncement(text) {
      const banner = document.getElementById('roomLiveGiftBanner');
      if (!banner) return;
      banner.textContent = text;
      banner.classList.remove('hidden');
      if (giftBannerTimer) clearTimeout(giftBannerTimer);
      giftBannerTimer = setTimeout(() => {
        banner.classList.add('hidden');
      }, 3600);
    }

    function launchFlyingGiftAnimation({ emoji, label, fromSeatType, fromSeatIndex, fromUserId, toSeatType, toSeatIndex, toUserId }) {
      const fromEl = getSeatDomElement(fromSeatType, fromSeatIndex, fromUserId) || document.getElementById('roomStageBox');
      const toEl = getSeatDomElement(toSeatType, toSeatIndex, toUserId) || document.getElementById('roomStageBox');
      if (!fromEl || !toEl) return;

      const fRect = fromEl.getBoundingClientRect();
      const tRect = toEl.getBoundingClientRect();

      const startX = fRect.left + fRect.width / 2;
      const startY = fRect.top + fRect.height / 2;
      const endX = tRect.left + tRect.width / 2;
      const endY = tRect.top + tRect.height / 2;

      const flyer = document.createElement('div');
      flyer.className = 'flying-gift-item';
      flyer.style.left = `${startX}px`;
      flyer.style.top = `${startY}px`;
      flyer.innerHTML = `
        <div class="flying-gift-emoji">${emoji}</div>
        ${label ? `<div class="flying-gift-label">${label}</div>` : ''}
      `;
      document.body.appendChild(flyer);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          flyer.style.left = `${endX}px`;
          flyer.style.top = `${endY}px`;
          flyer.style.transform = 'translate(-50%, -50%) scale(1.18)';
          flyer.style.opacity = '0.15';
        });
      });

      setTimeout(() => {
        if (flyer.parentNode) flyer.parentNode.removeChild(flyer);
      }, 950);
    }

    function showExpressionOnTargetDp({ targetSeatType, targetSeatIndex, targetUserId, giftId, emoji, fromName, repeatCount = 1 }) {
      const targetEl = getSeatDomElement(targetSeatType, targetSeatIndex, targetUserId);
      if (!targetEl) return;

      const isPotty = giftId === 'potty';
      const displayEmoji =
        giftId === 'anda' ? '🍳'
        : giftId === 'tamatar' ? '🍅💥'
        : giftId === 'potty' ? '💩'
        : (emoji || '🎁');

      const count = Math.max(1, Math.min(4, Number(repeatCount) || 1));
      for (let idx = 0; idx < count; idx++) {
        setTimeout(() => {
          const existing = targetEl.querySelector('.dp-expression-overlay');
          if (existing) existing.remove();

          const overlay = document.createElement('div');
          overlay.className = 'dp-expression-overlay';
          overlay.innerHTML = `
            ${isPotty ? '<span class="buzzing-fly-badge">🪰</span>' : ''}
            <div class="dp-expression-emoji">${displayEmoji}</div>
            ${fromName ? `<div class="dp-expression-tag">${fromName}</div>` : ''}
          `;
          targetEl.appendChild(overlay);

          setTimeout(() => {
            if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
          }, isPotty ? 1450 : 900);
        }, idx * 220);
      }
    }

    async function sendGiftToHost(giftId) {
      if (!me) return;
      const selEl = document.getElementById('giftRecipientSelect');
      const targetId = String(selEl?.value || selectedGiftTargetId || '').trim();
      const activeHost = (room.hostSeats || []).find(Boolean);
      const finalTargetId = targetId || (activeHost ? String(activeHost.userId) : '');

      if (!finalTargetId) {
        return showToast('पहले रूम में Receiver चुनें');
      }

      try {
        const res = await fetch('/api/room/gift', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            senderId: me._id,
            targetUserId: finalTargetId,
            hostUserId: activeHost?.userId || finalTargetId,
            roomId: currentRoomId,
            giftId
          })
        });
        const data = await res.json();
        if (!data.success) {
          if (data.lowCoins) openScreen('wallet');
          else if (data.error) showToast(data.error);
          return;
        }
        if (typeof data.giftsSentCount === 'number') {
          me.giftsSentCount = data.giftsSentCount;
        }
        if (!freeMode && me.gender === 'male' && typeof data.coins === 'number') {
          me.coins = data.coins;
          refreshHeader();
        }
      } catch (_) {}
    }

    async function seatSelfOnHostOptimistic(hIdx) {
      if (!me) return;
      const isRjRoom = room.roomType === 'rj';
      if (isRjRoom) {
        if (!me.isRj) return;
      } else if (me.gender !== 'female') {
        return;
      }

      micEnabled = true;
      updateMicButtonUI();

      const uidStr = String(me._id);
      room.hostSeats = (room.hostSeats || [null, null]).map((h) => (h && String(h.userId) === uidStr ? null : h));
      room.seats = (room.seats || Array(6).fill(null)).map((s) => (s && String(s.userId) === uidStr ? null : s));
      room.hostSeats[hIdx] = {
        userId: uidStr,
        name: me.name,
        avatar: me.avatar || '',
        language: me.language || 'Hindi',
        micOn: true,
        joinedAt: Date.now()
      };
      drawRoom();

      socket.emit('room:become_host', {
        roomId: currentRoomId,
        hostSeatIndex: hIdx,
        userId: me._id,
        name: me.name,
        language: me.language
      });

      await joinAudioChannel('audio_' + currentRoomId);
      if (me.gender === 'female') {
        startFemaleHostBilling();
      }
    }

    async function seatSelfOnMemberOptimistic(i) {
      if (!me) return;

      if (me.gender === 'female') {
        return showToast(t('femaleOnlySeatToast'));
      }

      const hasHost = (room.hostSeats || []).some(Boolean);
      if (!hasHost) {
        return showToast(t('maleNoRoomToast'));
      }

      if (room.roomType === 'rj') {
        requestSeatInRjRoom();
        return;
      }
      if (!freeMode && me.gender === 'male' && (me.coins || 0) < 4) {
        return openScreen('wallet');
      }

      micEnabled = true;
      updateMicButtonUI();

      const uidStr = String(me._id);
      room.seats = (room.seats || Array(6).fill(null)).map((s) => (s && String(s.userId) === uidStr ? null : s));
      room.hostSeats = (room.hostSeats || [null, null]).map((h) => (h && String(h.userId) === uidStr ? null : h));
      room.seats[i] = {
        userId: uidStr,
        name: me.name,
        avatar: me.avatar || '',
        gender: me.gender,
        micOn: true,
        joinedAt: Date.now()
      };
      drawRoom();

      socket.emit('room:take_seat', {
        roomId: currentRoomId,
        seatIndex: i,
        user: { userId: me._id, name: me.name, avatar: me.avatar || '', gender: me.gender }
      });

      await joinAudioChannel('audio_' + currentRoomId);
      if (me.gender === 'male') {
        startMaleSeatBilling();
      }
    }

    function maybeAutoSeatMemberOnEnter() {
      if (!me || !activeRoomOpened || !currentRoomId || me.gender === 'female') return;
      if (amISeatedInCurrentRoom()) return;
      const rType = room.roomType === 'voice' ? 'friend_making' : (room.roomType || 'friend_making');
      if (rType === 'rj') return;
      if (!(room.hostSeats || []).some(Boolean)) return;
      if (autoSeatAttemptedRoomId === currentRoomId) return;

      const freeIdx = (room.seats || []).findIndex((s) => !s);
      if (freeIdx < 0) return;

      autoSeatAttemptedRoomId = currentRoomId;
      seatSelfOnMemberOptimistic(freeIdx);
    }

    function drawRoom() {
      if (!activeRoomOpened) return;
      document.getElementById('roomLobbyContainer')?.classList.add('hidden');
      const rType = room.roomType === 'voice' ? 'friend_making' : (room.roomType || 'friend_making');
      const isRjRoom = rType === 'rj';
      const typeMeta = getRoomTypeMeta(rType);

      document.getElementById('roomHeading').textContent = room.title || (isRjRoom ? t('rjRoom') : t('voiceChat'));
      const catBadge = document.getElementById('roomCategoryBadge');
      if (catBadge) catBadge.textContent = typeMeta.label;
      document.getElementById('hostStageLabel').textContent = 'HOST SEATS';
      document.getElementById('seatsLabel').textContent = 'Member Seats';

      const isSeatedMe = amISeatedInCurrentRoom();
      const isHostMe = amIHostInCurrentRoom();

      const hostMusicBtns = document.getElementById('hostMusicButtonsGroup');
      const musicDrawerBtn = document.getElementById('btnToggleMusicDrawer');
      const musicSearchBox = document.getElementById('musicSearchControls');
      if (hostMusicBtns) hostMusicBtns.classList.toggle('hidden', !isHostMe);
      if (musicDrawerBtn) musicDrawerBtn.classList.toggle('hidden', !isHostMe);
      if (musicSearchBox && !isHostMe) {
        musicDrawerOpen = false;
        musicSearchBox.classList.add('hidden');
      }

      document.getElementById('seatedMicControls').classList.toggle('hidden', !isSeatedMe);
      document.getElementById('roomSeatLockNotice').classList.toggle('hidden', isSeatedMe);
      document.getElementById('roomChatFormBox').classList.toggle('hidden', !isSeatedMe);

      const rjBox = document.getElementById('rjSeatRequestsPanel');
      rjBox.classList.toggle('hidden', !isRjRoom);
      if (isRjRoom) {
        const reqs = room.seatRequests || [];
        document.getElementById('rjRequestsListBox').innerHTML = !reqs.length
          ? '<div style="font-size:11px; color:var(--muted);">—</div>'
          : reqs.map((rq) => `
            <div class="user-row">
              <span><strong>${rq.name}</strong></span>
              ${isHostMe && me?.isRj
                ? `<button type="button" class="pill-btn live-pulse" onclick="rjAssignSeat('${rq.userId}')">Seat</button>`
                : `<span style="font-size:11px; color:#fcd34d;">•</span>`}
            </div>
          `).join('');
      }

      if (!isSeatedMe && !activeCallSession && !joiningAgoraChannel && activeAgoraChannel) {
        leaveAudioChannel();
      }

      const hSeats = room.hostSeats || [null, null];
      const hostGrid = document.getElementById('hostSeatsGrid');
      hostGrid.innerHTML = '';

      let hostCount = 0;
      for (let hIdx = 0; hIdx < 2; hIdx++) {
        const h = hSeats[hIdx];
        if (h) hostCount++;
        const card = document.createElement('div');
        const isSpeaking = h ? Boolean(activeSpeakersMap.get(String(h.userId))) : false;
        card.className = 'host-seat-card ' + (h ? 'filled' : '') + (isSpeaking ? ' speaking-active' : '');
        card.setAttribute('data-host-slot', String(hIdx));
        if (h) {
          card.setAttribute('data-uid-slot', String(h.userId));
          const micIcon = !h.micOn ? '🔇' : '🎤';
          const micCls = !h.micOn ? 'muted' : (isSpeaking ? 'speaking' : '');
          card.innerHTML = `
            <div class="mini-avatar" data-dp-click="${h.userId}">${renderAvatarHtml(h.avatar, h.name)}</div>
            <div class="seat-title">${h.name}</div>
            <span class="mic-indicator-pill ${micCls}">${micIcon}</span>
            <span class="timer-badge" data-joined-at="${h.joinedAt || 0}">⏱️ ${formatStayTimer(h.joinedAt)}</span>
            <div class="seat-sub">${String(h.userId) === String(me?._id) ? 'Exit Host' : 'Host #' + (hIdx + 1)}</div>
          `;
          const dpNode = card.querySelector('[data-dp-click]');
          if (dpNode) {
            dpNode.onclick = (ev) => {
              ev.stopPropagation();
              openUserProfileModal(h.userId);
            };
          }
          card.onclick = async () => {
            if (String(h.userId) === String(me?._id)) {
              socket.emit('room:leave_host', { roomId: currentRoomId, userId: me._id });
              stopAllBillingTimers();
              await leaveAudioChannel();
            } else {
              selectedGiftTargetId = String(h.userId);
              syncGiftRecipientDropdown();
              showToast(`Selected ${h.name}`);
            }
          };
        } else {
          card.innerHTML = `
            <div style="font-size:15px;">${isRjRoom ? '🎧' : '🎙️'}</div>
            <div class="seat-title">Host #${hIdx + 1}</div>
            <div class="seat-sub">${me?.gender === 'female' || me?.isRj ? 'Host' : '—'}</div>
          `;
          card.onclick = () => seatSelfOnHostOptimistic(hIdx);
        }
        hostGrid.appendChild(card);
      }

      document.getElementById('hostSeatCount').textContent = `${hostCount}/2`;

      const grid = document.getElementById('seatsGrid');
      grid.innerHTML = '';
      let seatedCount = 0;

      for (let i = 0; i < 6; i++) {
        const seat = room.seats[i];
        if (seat) seatedCount++;
        const cell = document.createElement('div');
        const isSpeaking = seat ? Boolean(activeSpeakersMap.get(String(seat.userId))) : false;
        cell.className = 'seat-slot ' + (seat ? 'occupied' : '') + (isSpeaking ? ' speaking-active' : '');
        cell.setAttribute('data-member-slot', String(i));

        if (seat) {
          cell.setAttribute('data-uid-slot', String(seat.userId));
          const isMeSeat = String(seat.userId) === String(me?._id);
          const micIcon = !seat.micOn ? '🔇' : '🎤';
          const micCls = !seat.micOn ? 'muted' : (isSpeaking ? 'speaking' : '');
          cell.innerHTML = `
            <div class="mini-avatar" style="width:30px;height:30px;font-size:12px;" data-dp-click="${seat.userId}">${renderAvatarHtml(seat.avatar, seat.name)}</div>
            <div class="seat-title">${seat.name}</div>
            <span class="mic-indicator-pill ${micCls}">${micIcon}</span>
            <span class="timer-badge" data-joined-at="${seat.joinedAt || 0}">⏱️ ${formatStayTimer(seat.joinedAt)}</span>
          `;

          const dpNode = cell.querySelector('[data-dp-click]');
          if (dpNode) {
            dpNode.onclick = (ev) => {
              ev.stopPropagation();
              openUserProfileModal(seat.userId);
            };
          }

          if (!isMeSeat) {
            cell.onclick = () => {
              selectedGiftTargetId = String(seat.userId);
              syncGiftRecipientDropdown();
              showToast(`Selected ${seat.name}`);
            };
          }

          if (isMeSeat) {
            const leaveBtn = document.createElement('button');
            leaveBtn.type = 'button';
            leaveBtn.className = 'pill-btn';
            leaveBtn.style.padding = '3px 7px';
            leaveBtn.style.fontSize = '9px';
            leaveBtn.textContent = 'Leave';
            leaveBtn.onclick = async (ev) => {
              ev.stopPropagation();
              socket.emit('room:leave_seat', { roomId: currentRoomId, userId: me._id });
              stopAllBillingTimers();
              await leaveAudioChannel();
            };
            cell.appendChild(leaveBtn);
          } else if (isHostMe) {
            const ctrlRow = document.createElement('div');
            ctrlRow.style.display = 'flex';
            ctrlRow.style.gap = '3px';
            ctrlRow.style.marginTop = '1px';

            const muteBtn = document.createElement('button');
            muteBtn.type = 'button';
            muteBtn.className = 'pill-btn';
            muteBtn.style.padding = '2px 6px';
            muteBtn.style.fontSize = '9px';
            muteBtn.textContent = seat.micOn ? 'Mute' : 'Unmute';
            muteBtn.onclick = (ev) => {
              ev.stopPropagation();
              hostToggleMemberMic(seat.userId, seat.micOn);
            };

            const kickBtn = document.createElement('button');
            kickBtn.type = 'button';
            kickBtn.className = 'pill-btn muted-state';
            kickBtn.style.padding = '2px 6px';
            kickBtn.style.fontSize = '9px';
            kickBtn.textContent = 'Kick';
            kickBtn.onclick = (ev) => {
              ev.stopPropagation();
              hostKickMember(seat.userId);
            };

            ctrlRow.appendChild(muteBtn);
            ctrlRow.appendChild(kickBtn);
            cell.appendChild(ctrlRow);
          }
        } else {
          cell.innerHTML = `
            <div style="font-size:14px; color:#5eead4;">➕</div>
            <div class="seat-title">Seat #${i + 1}</div>
          `;
          cell.onclick = () => seatSelfOnMemberOptimistic(i);
        }
        grid.appendChild(cell);
      }

      document.getElementById('seatCountText').textContent = `${seatedCount}/6 Seated`;
      syncGiftRecipientDropdown();
      syncRoomMusicPlayer();

      const stream = document.getElementById('chatStream');
      stream.innerHTML = '';
      (room.messages || []).forEach((m) => {
        const isMine = m.senderName === me?.name;
        const wrap = document.createElement('div');
        wrap.className = `msg-row ${isMine ? 'mine' : 'theirs'}`;
        wrap.innerHTML = `
          <div class="chat-bubble"><strong>${m.senderName}:</strong> ${m.text}</div>
        `;
        stream.appendChild(wrap);
      });
      stream.scrollTop = stream.scrollHeight;
    }

    function sendReaction(emoji) {
      if (!me || !amISeatedInCurrentRoom()) return;
      const selEl = document.getElementById('giftRecipientSelect');
      const targetId = String(selEl?.value || selectedGiftTargetId || me._id);
      socket.emit('room:reaction', {
        roomId: currentRoomId,
        emoji,
        fromUserId: me._id,
        fromName: me.name,
        toUserId: targetId
      });
    }

    function sendChat() {
      if (!me || !amISeatedInCurrentRoom()) return;
      const inp = document.getElementById('chatInput');
      const txt = inp.value.trim();
      if (!txt) return;
      inp.value = '';
      socket.emit('room:chat', {
        roomId: currentRoomId,
        senderId: me._id,
        senderName: me.name,
        gender: me.gender,
        text: txt
      });
    }

    function setChatFilter(mode) {
      chatFilterMode = mode;
      document.getElementById('chipAll').classList.toggle('active', mode === 'all');
      document.getElementById('chipFriends').classList.toggle('active', mode === 'friends');
      document.getElementById('chipOnline').classList.toggle('active', mode === 'online');
      renderChatInbox();
    }

    async function fetchSocialPeople() {
      if (!me) return;
      try {
        const res = await fetch('/api/social/people?userId=' + encodeURIComponent(me._id));
        const data = await res.json();
        if (!data.success) return;
        friendIds = (data.friendIds || []).map(String);
        blockedIds = (data.blockedIds || []).map(String);
        onlinePeople = data.onlinePeople || [];
        blockedPeople = data.blockedPeople || [];
        renderChatInbox();
      } catch (_) {}
    }

    function renderChatInbox() {
      const box = document.getElementById('chatInboxListBox');
      const bBox = document.getElementById('blockedListBox');
      document.getElementById('blockedCountBadge').textContent = `${blockedPeople.length}`;

      let list = (onlinePeople || []).map((p) => ({
        ...p,
        isFriend: friendIds.includes(String(p._id)),
        isOnline: true
      }));

      if (chatFilterMode === 'friends') {
        list = list.filter((p) => p.isFriend);
      } else if (chatFilterMode === 'online') {
        list = list.filter((p) => p.isOnline);
      }

      if (!list.length) {
        box.innerHTML = '<div style="font-size:12px; color:var(--muted); padding:10px 0;">—</div>';
      } else {
        box.innerHTML = list.map((p) => `
          <div class="inbox-row" onclick='openDmWith(${JSON.stringify(p)})'>
            <div style="display:flex; align-items:center; gap:10px; min-width:0;">
              <div class="mini-avatar" style="width:44px;height:44px;font-size:15px;" onclick='event.stopPropagation(); openUserProfileModal("${p._id}")'>${renderAvatarHtml(p.avatar, p.name)}</div>
              <div style="min-width:0;">
                <div style="font-weight:800; font-size:14px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                  ${p.name}
                </div>
                <div style="font-size:11px; color:var(--muted);">
                  ${p.language || 'Hindi'} ${p.isFriend ? '• <span style="color:#5eead4; font-weight:800;">Friend</span>' : ''}
                </div>
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
              <span class="status-dot status-online">● Online</span>
              <span class="pill-btn live-pulse">Chat</span>
            </div>
          </div>
        `).join('');
      }

      if (!blockedPeople.length) {
        bBox.innerHTML = '<div style="font-size:12px; color:var(--muted);">—</div>';
      } else {
        bBox.innerHTML = blockedPeople.map((p) => `
          <div class="person-card">
            <div style="display:flex; align-items:center; gap:9px;">
              <div class="mini-avatar" style="width:36px;height:36px;font-size:14px;" onclick='openUserProfileModal("${p._id}")'>${renderAvatarHtml(p.avatar, p.name)}</div>
              <div>
                <div style="font-weight:800; font-size:13px;">${p.name}</div>
              </div>
            </div>
            <button type="button" class="pill-btn" onclick="toggleBlock('${p._id}')">Unblock</button>
          </div>
        `).join('');
      }
    }

    async function toggleBlock(targetUserId) {
      if (!me) return;
      try {
        const res = await fetch('/api/block/toggle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: me._id, targetUserId })
        });
        const data = await res.json();
        if (data.success) {
          if (activeDmPartner && String(activeDmPartner._id) === String(targetUserId)) {
            closeDmChat();
          }
          await fetchSocialPeople();
        }
      } catch (_) {}
    }

    function blockCurrentDmPartner() {
      if (!activeDmPartner) return;
      toggleBlock(activeDmPartner._id);
    }

    async function openDmWith(partner) {
      if (!me) return;
      activeDmPartner = partner;
      document.getElementById('personalChatPanel').classList.remove('hidden');
      document.getElementById('dmPartnerAvatarBox').innerHTML = renderAvatarHtml(partner.avatar, partner.name);
      document.getElementById('dmPartnerTitle').textContent = partner.name;
      document.getElementById('dmPartnerSubMeta').textContent = `${partner.language || 'Hindi'} • ● Online`;

      const isFrnd = friendIds.includes(String(partner._id));
      document.getElementById('dmFriendBadge').classList.toggle('hidden', !isFrnd);

      try {
        const res = await fetch(`/api/dm/history?userA=${encodeURIComponent(me._id)}&userB=${encodeURIComponent(partner._id)}`);
        const data = await res.json();
        dmMessages = data.messages || [];
        if (data.isFriend) {
          document.getElementById('dmFriendBadge').classList.remove('hidden');
        }
        drawDmMessages();
      } catch (_) {}
    }

    function closeDmChat() {
      activeDmPartner = null;
      document.getElementById('personalChatPanel')?.classList.add('hidden');
      activeRoomOpened = false;
      resetRoomClientState('');
      document.getElementById('activeRoomStagePanel')?.classList.add('hidden');
      document.getElementById('roomLobbyContainer')?.classList.remove('hidden');
      selectHubMode('voice');
      openScreen('room');
    }

    function drawDmMessages() {
      const box = document.getElementById('dmStream');
      if (!box) return;
      box.innerHTML = dmMessages.map((m) => {
        const isMine = String(m.senderId) === String(me?._id);
        let bodyHtml = `<div>${m.text || ''}</div>`;

        if (m.msgType === 'image') {
          if (m.needsUnlock && !isMine) {
            bodyHtml += `<div style="margin-top:6px;"><button type="button" class="pill-btn live-pulse" onclick="unlockPhoto('${m._id}')">🔓 100c</button></div>`;
          } else if (m.mediaData) {
            bodyHtml += `<div style="margin-top:6px;"><img src="${m.mediaData}" style="max-width:190px; border-radius:10px; display:block;" /></div>`;
          }
        } else if (m.msgType === 'audio' && m.mediaData) {
          bodyHtml += `<div style="margin-top:6px;"><audio controls src="${m.mediaData}" style="max-width:210px; height:32px;"></audio></div>`;
        }

        const tickHtml = isMine
          ? (m.isRead
            ? `<span class="dm-tick-read">✓✓</span>`
            : `<span class="dm-tick-single">✓</span>`)
          : '';

        const metaHtml = `
          <div class="dm-meta-row">
            <span>${m.time || ''}</span>
            ${tickHtml}
          </div>
        `;

        return `
          <div class="msg-row ${isMine ? 'mine' : 'theirs'}">
            <div class="${isMine ? 'dm-bubble-mine' : 'dm-bubble-theirs'}">${bodyHtml}${metaHtml}</div>
          </div>
        `;
      }).join('');
      box.scrollTop = box.scrollHeight;
    }

    async function unlockPhoto(messageId) {
      if (!me) return;
      try {
        const res = await fetch('/api/dm/unlock-photo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messageId, userId: me._id })
        });
        const data = await res.json();
        if (!data.success) {
          if (data.lowCoins) openScreen('wallet');
          return;
        }
        if (typeof data.coins === 'number') {
          me.coins = data.coins;
          refreshHeader();
        }
        dmMessages = dmMessages.map((m) =>
          String(m._id) === String(messageId) ? { ...m, mediaData: data.mediaData, needsUnlock: false } : m
        );
        drawDmMessages();
      } catch (_) {}
    }

    async function sendDmPhoto(event) {
      if (!me || !activeDmPartner) return;
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = async () => {
          const canvas = document.createElement('canvas');
          const maxSide = 480;
          const ratio = Math.min(maxSide / img.width, maxSide / img.height, 1);
          canvas.width = Math.round(img.width * ratio);
          canvas.height = Math.round(img.height * ratio);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.68);

          try {
            const res = await fetch('/api/dm/send', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                senderId: me._id,
                receiverId: activeDmPartner._id,
                msgType: 'image',
                mediaData: dataUrl
              })
            });
            const data = await res.json();
            if (!data.success) {
              if (data.lowCoins) openScreen('wallet');
              return;
            }
            me.coins = data.coins;
            refreshHeader();
          } catch (_) {}
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }

    async function toggleDmVoiceNote() {
      if (!me || !activeDmPartner) return;
      const btn = document.getElementById('dmVoiceBtn');

      if (!isRecordingDmVoice) {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
          return;
        }
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          dmAudioChunks = [];
          dmRecorder = new MediaRecorder(stream);
          dmRecorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) dmAudioChunks.push(ev.data);
          };
          dmRecorder.onstop = async () => {
            stream.getTracks().forEach((t) => t.stop());
            const blob = new Blob(dmAudioChunks, { type: dmRecorder?.mimeType || 'audio/webm' });
            const base64Audio = await new Promise((resolve) => {
              const fr = new FileReader();
              fr.onloadend = () => resolve(String(fr.result || ''));
              fr.readAsDataURL(blob);
            });
            try {
              const res = await fetch('/api/dm/send', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  senderId: me._id,
                  receiverId: activeDmPartner._id,
                  msgType: 'audio',
                  mediaData: base64Audio
                })
              });
              const data = await res.json();
              if (!data.success) {
                if (data.lowCoins) openScreen('wallet');
                return;
              }
              me.coins = data.coins;
              refreshHeader();
            } catch (_) {}
          };
          dmRecorder.start();
          isRecordingDmVoice = true;
          btn.textContent = '⏹️';
          btn.classList.add('muted-state');
        } catch (_) {}
      } else {
        isRecordingDmVoice = false;
        btn.textContent = '🎙️';
        btn.classList.remove('muted-state');
        if (dmRecorder && dmRecorder.state !== 'inactive') {
          dmRecorder.stop();
        }
      }
    }

    async function sendDmMessage() {
      const inp = document.getElementById('dmInput');
      const txt = inp.value.trim();
      if (!me || !activeDmPartner || !txt) return;

      const tempId = 'temp_' + Date.now();
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      inp.value = '';
      dmMessages = [
        ...dmMessages,
        {
          _id: tempId,
          senderId: String(me._id),
          senderName: me.name,
          receiverId: String(activeDmPartner._id),
          msgType: 'text',
          text: txt,
          isRead: false,
          time: nowTime
        }
      ];
      drawDmMessages();

      try {
        const res = await fetch('/api/dm/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            senderId: me._id,
            receiverId: activeDmPartner._id,
            msgType: 'text',
            text: txt
          })
        });
        const data = await res.json();
        if (!data.success) {
          dmMessages = dmMessages.filter((m) => m._id !== tempId);
          drawDmMessages();
          if (data.lowCoins) openScreen('wallet');
          return;
        }

        dmMessages = dmMessages.map((m) => (m._id === tempId ? data.message : m));
        drawDmMessages();
        if (typeof data.coins === 'number') me.coins = data.coins;
        if (typeof data.earnedCoins === 'number') me.earnedCoins = data.earnedCoins;
        refreshHeader();

        if (data.becameFriend) {
          document.getElementById('dmFriendBadge').classList.remove('hidden');
          showToast('🤝 Friend');
          fetchSocialPeople();
          loadProfileSummary();
        }
      } catch (_) {
        dmMessages = dmMessages.filter((m) => m._id !== tempId);
        drawDmMessages();
      }
    }

    function getPairChannel(id1, id2) {
      return 'call_' + [String(id1), String(id2)].sort().join('_');
    }

    async function submitUtrRecharge() {
      if (!me || me.gender !== 'male') return;
      const utrRef = document.getElementById('utrInputField').value.trim();
      if (!utrRef) return;

      try {
        const res = await fetch('/api/wallet/recharge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: me._id,
            packId: selectedPackId,
            utrRef
          })
        });
        const data = await res.json();
        if (!data.success) return;

        document.getElementById('utrInputField').value = '';
        await loadMaleRecharges();
        showToast('OK');
      } catch (_) {}
    }

    async function loadMaleRecharges() {
      if (!me || me.gender !== 'male') return;
      try {
        const res = await fetch('/api/wallet/recharges?userId=' + encodeURIComponent(me._id));
        const data = await res.json();
        const box = document.getElementById('maleRechargeHistoryBox');
        if (!box) return;
        if (!data.recharges || !data.recharges.length) {
          box.innerHTML = '<div style="font-size:12px; color:var(--muted);">—</div>';
          return;
        }
        box.innerHTML = data.recharges.map((r) => `
          <div class="user-row">
            <div>
              <strong>₹${r.rupees}</strong> (${r.coins}) • <strong>${r.utrRef}</strong>
            </div>
            <span style="font-weight:800; color:${r.status === 'approved' ? '#86efac' : r.status === 'rejected' ? '#fca5a5' : '#fcd34d'};">
              ${r.status.toUpperCase()}
            </span>
          </div>
        `).join('');
      } catch (_) {}
    }

    async function saveHostUpi() {
      if (!me || me.gender !== 'female') return;
      const upiId = document.getElementById('upiField').value.trim();
      try {
        const res = await fetch('/api/host/upi', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: me._id, upiId })
        });
        const data = await res.json();
        if (data.success) {
          me = data.user;
          localStorage.setItem(CACHED_USER_KEY, JSON.stringify(me));
          showToast('Saved');
        }
      } catch (_) {}
    }

    async function requestFemaleWithdraw() {
      if (!me || me.gender !== 'female') return;
      const coinsToWithdraw = Number(document.getElementById('withdrawCoinsInp').value) || 0;
      try {
        const res = await fetch('/api/female/withdraw', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: me._id, coinsToWithdraw })
        });
        const data = await res.json();
        if (!data.success) return;
        me = data.user;
        localStorage.setItem(CACHED_USER_KEY, JSON.stringify(me));
        refreshHeader();
        document.getElementById('withdrawCoinsInp').value = '';
        await loadFemaleWithdrawals();
        showToast('Sent');
      } catch (_) {}
    }

    async function loadFemaleWithdrawals() {
      if (!me || me.gender !== 'female') return;
      try {
        const res = await fetch('/api/female/withdrawals?userId=' + encodeURIComponent(me._id));
        const data = await res.json();
        const box = document.getElementById('femaleWithdrawHistoryBox');
        if (!box) return;
        if (!data.withdrawals || !data.withdrawals.length) {
          box.innerHTML = '<div style="font-size:12px; color:var(--muted);">—</div>';
          return;
        }
        box.innerHTML = data.withdrawals.map((w) => `
          <div class="user-row">
            <div>
              <strong>₹${w.rupeesAmount}</strong> (${w.coinsAmount}) • ${w.upiId}
            </div>
            <span style="font-weight:800; color:${w.status === 'paid' ? '#86efac' : w.status === 'rejected' ? '#fca5a5' : '#fcd34d'};">
              ${w.status.toUpperCase()}
            </span>
          </div>
        `).join('');
      } catch (_) {}
    }

    function renderAdminQrPreviews() {
      const box1 = document.getElementById('adminQr1PreviewBox');
      const box2 = document.getElementById('adminQr2PreviewBox');
      if (box1) {
        if (adminQr1Data) {
          box1.classList.remove('hidden');
          box1.innerHTML = `<img src="${adminQr1Data}" alt="QR 1" /><span style="font-size:11px; color:#86efac;">QR #1 Ready</span>`;
        } else {
          box1.classList.add('hidden');
          box1.innerHTML = '';
        }
      }
      if (box2) {
        if (adminQr2Data) {
          box2.classList.remove('hidden');
          box2.innerHTML = `<img src="${adminQr2Data}" alt="QR 2" /><span style="font-size:11px; color:#86efac;">QR #2 Ready</span>`;
        } else {
          box2.classList.add('hidden');
          box2.innerHTML = '';
        }
      }
    }

    function clearAdminQr(slot) {
      if (slot === 2) adminQr2Data = '';
      else adminQr1Data = '';
      renderAdminQrPreviews();
      showToast(`QR #${slot} cleared (click Save)`);
    }

    function handleAdminQrPicked(event, slot) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxSide = 420;
          const ratio = Math.min(maxSide / img.width, maxSide / img.height, 1);
          canvas.width = Math.round(img.width * ratio);
          canvas.height = Math.round(img.height * ratio);
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          if (slot === 2) adminQr2Data = dataUrl;
          else adminQr1Data = dataUrl;
          renderAdminQrPreviews();
          showToast(`QR #${slot} selected`);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }

    function adminAuthHeaders() {
      return {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + adminSessionToken
      };
    }

    async function loginAdminPanel() {
      const pin = document.getElementById('adminPinInp').value.trim();
      if (!pin) return showToast('Enter password');
      try {
        const res = await fetch(`${SECRET_CTRL_API}/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin })
        });
        const data = await res.json();
        if (!data.success || !data.token) {
          return showToast(data.error || 'Access denied');
        }
        adminSessionToken = data.token;
        await loadAdminDashboard();
      } catch (_) {
        showToast('Network error');
      }
    }

    async function loadAdminDashboard() {
      if (!adminSessionToken) return loginAdminPanel();
      try {
        const res = await fetch(`${SECRET_CTRL_API}/dashboard`, {
          method: 'POST',
          headers: adminAuthHeaders(),
          body: JSON.stringify({})
        });
        const data = await res.json();
        if (!data.success) {
          adminSessionToken = '';
          document.getElementById('adminControlsBox').classList.add('hidden');
          return showToast(data.error || 'Session expired');
        }

        const cfg = data.config;
        freeMode = Boolean(cfg.freeMode);
        adminQr1Data = cfg.adminQrImage || '';
        adminQr2Data = cfg.adminQrImage2 || '';
        renderAdminQrPreviews();

        document.getElementById('adminControlsBox').classList.remove('hidden');
        document.getElementById('systemSavingsBadge').textContent = `Savings: ${cfg.systemSavedCoins || 0} Coins`;
        document.getElementById('adminFreeModeSel').value = String(Boolean(cfg.freeMode));
        document.getElementById('adminWaInp').value = cfg.whatsappNumber || '919756790689';
        document.getElementById('adminUpiInp').value = cfg.adminUpiId || '';
        document.getElementById('adminUpi2Inp').value = cfg.adminUpiId2 || '';
        document.getElementById('adminPayeeInp').value = cfg.adminPayeeName || 'Pankhi Official';
        document.getElementById('adminNoteInp').value = cfg.paymentNote || '';

        const recs = data.recharges || [];
        document.getElementById('adminRechargeCount').textContent = `${recs.length}`;
        document.getElementById('adminRechargesList').innerHTML = !recs.length
          ? '<div style="font-size:12px; color:var(--muted);">—</div>'
          : recs.map((r) => `
            <div class="user-row">
              <div>
                <strong>${r.userName}</strong> (${r.phone}) • <strong>₹${r.rupees} (${r.coins} Coins)</strong>
                <div style="color:#5eead4; font-size:11px;">UTR: <strong>${r.utrRef}</strong> • ${r.status}</div>
              </div>
              ${r.status === 'pending' ? `
                <div style="display:flex; gap:5px;">
                  <button type="button" class="pill-btn live-pulse" onclick="handleRechargeAction('${r._id}', 'approved')">Approve</button>
                  <button type="button" class="pill-btn muted-state" onclick="handleRechargeAction('${r._id}', 'rejected')">Reject</button>
                </div>
              ` : `<span>${r.status.toUpperCase()}</span>`}
            </div>
          `).join('');

        const wds = data.withdrawals || [];
        document.getElementById('adminWdCount').textContent = `${wds.length}`;
        document.getElementById('adminWithdrawalsList').innerHTML = !wds.length
          ? '<div style="font-size:12px; color:var(--muted);">—</div>'
          : wds.map((w) => `
            <div class="user-row">
              <div>
                <strong>${w.userName}</strong> (${w.phone}) • <strong>₹${w.rupeesAmount}</strong>
                <div style="color:#5eead4; font-size:11px;">UPI: ${w.upiId} • ${w.status}</div>
              </div>
              ${w.status === 'pending' ? `
                <div style="display:flex; gap:5px;">
                  <button type="button" class="pill-btn live-pulse" onclick="handleWithdrawal('${w._id}', 'paid')">Mark Paid</button>
                  <button type="button" class="pill-btn muted-state" onclick="handleWithdrawal('${w._id}', 'rejected')">Reject</button>
                </div>
              ` : `<span>${w.status.toUpperCase()}</span>`}
            </div>
          `).join('');

        const smsLogs = data.smsLogs || [];
        document.getElementById('adminSmsLogCount').textContent = `${smsLogs.length}`;
        document.getElementById('adminSmsLogsList').innerHTML = !smsLogs.length
          ? '<div style="font-size:12px; color:var(--muted);">—</div>'
          : smsLogs.map((l) => `
            <div class="user-row">
              <div>
                <strong>${l.phone}</strong> • <span style="color:${l.status === 'failed' || l.status === 'blocked' ? '#fca5a5' : '#86efac'}; font-weight:800;">${String(l.status || '').toUpperCase()}</span>
                <div style="color:var(--muted); font-size:11px;">
                  ${l.gatewaySmsId ? 'ID: ' + l.gatewaySmsId + ' • ' : ''}Tries: ${l.attempts || 1}${l.error ? ' • ' + l.error : ''}
                </div>
              </div>
            </div>
          `).join('');

        const users = data.users || [];
        document.getElementById('adminUserCount').textContent = `${users.length} Users`;
        document.getElementById('adminUsersList').innerHTML = users.map((u) => `
          <div class="user-row">
            <div>
              <strong>${u.name}</strong> (${u.gender}${u.isRj ? ' • RJ' : ''}) • ${u.phone}
              <div style="color:var(--muted); font-size:11px;">
                ${u.isOnline ? 'Online' : 'Offline'} • Coins: ${u.coins || 0} • Earned: ${u.earnedCoins || 0} • ${u.isBanned ? 'BANNED' : 'Active'}
              </div>
            </div>
            <div style="display:flex; gap:5px; flex-wrap:wrap;">
              <button type="button" class="pill-btn ${u.isRj ? 'live-pulse' : ''}" onclick="deviceAction('${u._id}', 'toggle_rj')">${u.isRj ? 'RJ: ON' : 'Make RJ'}</button>
              <button type="button" class="pill-btn" onclick="deviceAction('${u._id}', 'approve')">Approve</button>
              <button type="button" class="pill-btn" onclick="deviceAction('${u._id}', 'reset')">Reset Dev</button>
              <button type="button" class="pill-btn muted-state" onclick="deviceAction('${u._id}', 'ban')">${u.isBanned ? 'Unban' : 'Ban'}</button>
              <button type="button" class="pill-btn" onclick="deleteAdminUser('${u._id}')">Del</button>
            </div>
          </div>
        `).join('');
      } catch (_) {}
    }

    async function changeAdminPassword() {
      const currentPin = document.getElementById('oldAdminPinInp').value.trim();
      const newPin = document.getElementById('newAdminPinInp').value.trim();
      if (!currentPin || newPin.length < 4) {
        return showToast('Min 4 chars new password');
      }
      try {
        const res = await fetch(`${SECRET_CTRL_API}/change-pin`, {
          method: 'POST',
          headers: adminAuthHeaders(),
          body: JSON.stringify({ currentPin, newPin })
        });
        const data = await res.json();
        if (!data.success) {
          return showToast(data.error || 'Failed');
        }
        adminSessionToken = data.token || adminSessionToken;
        document.getElementById('adminPinInp').value = newPin;
        document.getElementById('oldAdminPinInp').value = '';
        document.getElementById('newAdminPinInp').value = '';
        showToast('Password updated ✅');
      } catch (_) {
        showToast('Network error');
      }
    }

    async function handleRechargeAction(rechargeId, status) {
      const res = await fetch(`${SECRET_CTRL_API}/recharge-action`, {
        method: 'POST',
        headers: adminAuthHeaders(),
        body: JSON.stringify({ rechargeId, status })
      });
      const data = await res.json();
      if (data.success) await loadAdminDashboard();
    }

    async function handleWithdrawal(withdrawalId, status) {
      const res = await fetch(`${SECRET_CTRL_API}/withdrawal-action`, {
        method: 'POST',
        headers: adminAuthHeaders(),
        body: JSON.stringify({ withdrawalId, status })
      });
      const data = await res.json();
      if (data.success) await loadAdminDashboard();
    }

    async function deviceAction(userId, action) {
      const res = await fetch(`${SECRET_CTRL_API}/device-action`, {
        method: 'POST',
        headers: adminAuthHeaders(),
        body: JSON.stringify({ userId, action })
      });
      const data = await res.json();
      if (data.success) await loadAdminDashboard();
    }

    async function resetAllOffline() {
      const res = await fetch(`${SECRET_CTRL_API}/reset-offline`, {
        method: 'POST',
        headers: adminAuthHeaders(),
        body: JSON.stringify({})
      });
      const data = await res.json();
      if (data.success) await loadAdminDashboard();
    }

    async function deleteAdminUser(userId) {
      const res = await fetch(`${SECRET_CTRL_API}/delete-user`, {
        method: 'POST',
        headers: adminAuthHeaders(),
        body: JSON.stringify({ userId })
      });
      const data = await res.json();
      if (data.success) await loadAdminDashboard();
    }

    async function saveAdminSettings() {
      const body = {
        freeMode: document.getElementById('adminFreeModeSel').value === 'true',
        whatsappNumber: document.getElementById('adminWaInp').value.trim(),
        adminUpiId: document.getElementById('adminUpiInp').value.trim(),
        adminQrImage: adminQr1Data,
        adminUpiId2: document.getElementById('adminUpi2Inp').value.trim(),
        adminQrImage2: adminQr2Data,
        adminPayeeName: document.getElementById('adminPayeeInp').value.trim(),
        paymentNote: document.getElementById('adminNoteInp').value.trim()
      };

      const res = await fetch(`${SECRET_CTRL_API}/settings`, {
        method: 'POST',
        headers: adminAuthHeaders(),
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!data.success) return showToast(data.error || 'Error');

      freeMode = Boolean(data.config.freeMode);
      await fetchPublicConfig();
      refreshHeader();
      showToast('Saved ✅');
    }

    socket.on('call:incoming', (data) => {
      if (!me || String(data.calleeId) !== String(me._id)) return;
      showIncomingRingModal(data);
    });

    socket.on('call:accepted', async (data) => {
      if (!me) return;
      const isCaller = String(data.callerId) === String(me._id);
      const isCallee = String(data.calleeId) === String(me._id);
      if (!isCaller && !isCallee) return;

      stopRingingTimers();
      const peerId = isCaller ? data.calleeId : data.callerId;
      const peerName = activeCallSession?.peerName || 'User';
      const peerAvatar = activeCallSession?.peerAvatar || '';

      activeCallSession = {
        callKey: data.callKey,
        peerUserId: String(peerId),
        peerName,
        peerAvatar,
        callType: 'voice'
      };

      openFullCallOverlay({
        peerName,
        peerAvatar,
        statusText: '00:00',
        isConnected: true
      });

      await joinAudioChannel(data.callKey);
    });

    socket.on('call:declined', async () => {
      stopRingingTimers();
      if (callBillingTimer) {
        clearInterval(callBillingTimer);
        callBillingTimer = null;
      }
      activeCallSession = null;
      await leaveAudioChannel();
      closeFullCallOverlay();
    });

    socket.on('call:ended', async () => {
      hideIncomingRingModal();
      if (callBillingTimer) {
        clearInterval(callBillingTimer);
        callBillingTimer = null;
      }
      activeCallSession = null;
      await leaveAudioChannel();
      closeFullCallOverlay();
    });

    socket.on('connect', () => {
      if (me?._id) {
        socket.emit('user:online', { userId: me._id });
        if (activeRoomOpened && currentRoomId) {
          socket.emit('room:join', { roomId: currentRoomId, userId: me._id });
        }
        if (activeAgoraChannel && (activeCallSession || amISeatedInCurrentRoom())) {
          joinAudioChannel(activeAgoraChannel);
        }
      }
    });

    socket.on('rooms:list', (list) => {
      roomsList = list || [];
      renderLiveRoomsList();
    });

    socket.on('room:switched', async (newRoom) => {
      if (!newRoom || !activeRoomOpened) return;
      currentRoomId = newRoom.roomId;
      room = newRoom;
      activeSpeakersMap.clear();
      applyMusicDuckingState(false);
      document.getElementById('roomLobbyContainer')?.classList.add('hidden');
      document.getElementById('activeRoomStagePanel').classList.remove('hidden');
      renderLiveRoomsList();
      drawRoom();
      maybeAutoSeatMemberOnEnter();
      if (amISeatedInCurrentRoom()) {
        await joinAudioChannel('audio_' + currentRoomId);
        if (me?.gender === 'female') startFemaleHostBilling();
        else if (!freeMode) startMaleSeatBilling();
      }
    });

    socket.on('room:state', async (state) => {
      if (!state || !activeRoomOpened) return;
      if (state.roomId === currentRoomId) {
        room = state;
        drawRoom();
        maybeAutoSeatMemberOnEnter();
        if (amISeatedInCurrentRoom() && activeAgoraChannel !== sanitizeAgoraChannelName('audio_' + currentRoomId)) {
          await joinAudioChannel('audio_' + currentRoomId);
        }
      }
    });

    socket.on('room:speaking', ({ roomId, userId, speaking }) => {
      if (!activeRoomOpened || roomId !== currentRoomId || !userId) return;
      const uid = String(userId);
      activeSpeakersMap.set(uid, Boolean(speaking));

      const anySpeaking = Array.from(activeSpeakersMap.values()).some(Boolean);
      applyMusicDuckingState(anySpeaking);

      const slotEl = document.querySelector(`[data-uid-slot="${uid}"]`);
      if (slotEl) {
        slotEl.classList.toggle('speaking-active', Boolean(speaking));
        const pill = slotEl.querySelector('.mic-indicator-pill');
        if (pill && !pill.classList.contains('muted')) {
          pill.classList.toggle('speaking', Boolean(speaking));
          pill.textContent = '🎤';
        }
      }
    });

    socket.on('room:error', ({ error }) => {
      if (error) showToast(error);
    });

    socket.on('room:mic_forced', async ({ roomId, targetUserId, micOn }) => {
      if (roomId !== currentRoomId || !me) return;
      if (String(targetUserId) === String(me._id)) {
        micEnabled = Boolean(micOn);
        if (agoraLocalAudioTrack) {
          try { await agoraLocalAudioTrack.setMuted(!micEnabled); } catch (_) {}
        }
        if (!micEnabled && lastBroadcastSpeaking) {
          lastBroadcastSpeaking = false;
          socket.emit('room:speaking', { roomId: currentRoomId, userId: me._id, speaking: false });
        }
        updateMicButtonUI();
      }
    });

    socket.on('room:kicked_member', async ({ roomId, targetUserId, reason }) => {
      if (roomId !== currentRoomId || !me) return;
      if (String(targetUserId) === String(me._id)) {
        stopAllBillingTimers();
        await leaveAudioChannel();
        if (reason === 'LOW_COINS') {
          openScreen('wallet');
        }
      }
    });

    socket.on('room:kicked_notice', ({ message }) => {
      if (message) showToast(message);
    });

    socket.on('room:chat_blocked', ({ error }) => {
      if (error) showToast(error);
    });

    socket.on('room:gift', (g) => {
      if (!g || !activeRoomOpened || g.roomId !== currentRoomId) return;
      playGiftSoundEffect(g.giftId);
      const cleanBanner = formatLocalizedGiftBanner(g);
      showRoomGiftAnnouncement(cleanBanner);

      const stream = document.getElementById('chatStream');
      if (stream) {
        const wrap = document.createElement('div');
        wrap.className = 'msg-row theirs';
        wrap.innerHTML = `<div class="chat-bubble">${cleanBanner}</div>`;
        stream.appendChild(wrap);
        stream.scrollTop = stream.scrollHeight;
      }

      launchFlyingGiftAnimation({
        emoji: g.emoji || '🎁',
        label: g.giftName || '',
        fromSeatType: g.fromSeatType,
        fromSeatIndex: g.fromSeatIndex,
        fromUserId: g.fromUserId,
        toSeatType: g.toSeatType,
        toSeatIndex: g.toSeatIndex,
        toUserId: g.toUserId
      });
      showExpressionOnTargetDp({
        targetSeatType: g.toSeatType,
        targetSeatIndex: g.toSeatIndex,
        targetUserId: g.toUserId,
        giftId: g.giftId,
        emoji: g.emoji || '🎁',
        fromName: g.fromName || '',
        repeatCount: g.giftId === 'chappal' ? 4 : 1
      });
      if (inspectedProfileData && (String(inspectedProfileData._id) === String(g.toUserId) || String(inspectedProfileData._id) === String(g.fromUserId))) {
        openUserProfileModal(inspectedProfileData._id);
      }
    });

    socket.on('room:chat', (msg) => {
      if (msg && activeRoomOpened && msg.roomId === currentRoomId) {
        const exists = (room.messages || []).some((item) => item.id === msg.id);
        if (!exists) {
          room.messages = [...(room.messages || []), msg];
          drawRoom();
        }
      }
    });

    socket.on('room:reaction', (r) => {
      if (!r || !activeRoomOpened || r.roomId !== currentRoomId || !r.emoji) return;
      const targetId = r.toUserId || r.fromUserId;
      if (r.toName) {
        showRoomGiftAnnouncement(`${r.emoji} ${r.fromName} → ${r.toName}`);
      }
      if (r.fromUserId && targetId && String(r.fromUserId) !== String(targetId)) {
        launchFlyingGiftAnimation({
          emoji: r.emoji,
          label: '',
          fromSeatType: r.fromSeatType,
          fromSeatIndex: r.fromSeatIndex,
          fromUserId: r.fromUserId,
          toSeatType: r.toSeatType,
          toSeatIndex: r.toSeatIndex,
          toUserId: targetId
        });
      }
      showExpressionOnTargetDp({
        targetSeatType: r.toSeatType || r.fromSeatType,
        targetSeatIndex: r.toSeatIndex ?? r.fromSeatIndex,
        targetUserId: targetId,
        emoji: r.emoji,
        fromName: r.fromName || '',
        repeatCount: 1
      });
    });

    socket.on('presence:updated', () => {
      if (me) {
        fetchSocialPeople();
        loadProfileSummary();
      }
    });

    socket.on('dm:read', ({ pairKey, messageId }) => {
      if (!me || !activeDmPartner) return;
      const curPair = getPairKey(me._id, activeDmPartner._id);
      if (pairKey && pairKey !== curPair) return;

      dmMessages = dmMessages.map((m) => {
        if (String(m.senderId) === String(me._id)) {
          if (!messageId || String(m._id) === String(messageId)) {
            return { ...m, isRead: true };
          }
        }
        return m;
      });
      drawDmMessages();
    });

    socket.on('dm:message', (msg) => {
      if (!me) return;
      const isForMe = String(msg.receiverId) === String(me._id);
      if (isForMe && String(msg.senderId) !== String(me._id)) {
        triggerNativeMessageAlert(msg.senderName || 'Pankhi', msg.text || 'New message');
      }
      if (!activeDmPartner) return;
      const isRelevant =
        (String(msg.senderId) === String(me._id) && String(msg.receiverId) === String(activeDmPartner._id)) ||
        (String(msg.senderId) === String(activeDmPartner._id) && String(msg.receiverId) === String(me._id));
      if (isRelevant) {
        const exists = dmMessages.some((m) => String(m._id) === String(msg._id));
        if (!exists) {
          dmMessages = [...dmMessages, msg];
          drawDmMessages();
        }
        if (String(msg.senderId) === String(activeDmPartner._id)) {
          fetch('/api/dm/mark-read', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: me._id, partnerId: activeDmPartner._id })
          }).catch(() => {});
        }
      }
    });

    socket.on('config:updated', async (cfg) => {
      if (cfg?.appVersion) await checkAndApplyAutoUpdate(cfg.appVersion);
      freeMode = Boolean(cfg.freeMode);
      appConfig = {
        ...appConfig,
        ...cfg,
        packs: FALLBACK_PACKS
      };
      renderPacksUI();
      refreshHeader();
    });

    applyLanguage(currentAppLang);

    if (isSecretAdminUrl) {
      openScreen('admin');
    }

    if (!(incomingRoomParam && isNormalMobileBrowser && !isSecretAdminUrl)) {
      if (localStorage.getItem(SESSION_KEY) || localStorage.getItem(CACHED_USER_KEY)) {
        document.getElementById('loginPanel')?.classList.add('hidden');
        const dockEl = document.getElementById('dockBar');
        if (dockEl) dockEl.style.display = 'flex';
      }
    }

    (async () => {
      if (!(incomingRoomParam && isNormalMobileBrowser && !isSecretAdminUrl)) {
        await tryAutoLoginOnLoad();
      }
      await fetchPublicConfig();
    })();
  </script>
</body>
</html>
