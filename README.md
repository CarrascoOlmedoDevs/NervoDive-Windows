# NervoDive 0.7.4 - CODEVS

Windows x64 technical preview. The executable's application code is written in Blood. It uses Windows APIs and the Microsoft runtime. No Python or Node installation is needed for the native HTTP providers. Codex requires the official Windows WinGet installation and ChatGPT sign-in. Providers may have separate usage costs.

## Observe and verify

- /chess starts a local engine match from the initial position. Stockfish supplies both sides at depth 7 and 2. A single UCI process checks the actual position key, side, legal moves and game outcome after each step. Limits are 240 plies, 120 seconds between checks of the clock budget and two optional model calls. Escape in a foreground classic console stops at a step boundary. Ctrl+C exits the terminal program.
- /chess followed by a goal such as "open with d2d4" sends the goal, local position and allowed moves to the chosen provider for the opening and optionally a repeated position. Invalid decisions fall back to a legal local move. The model does not see Chrome. The terminal keeps the result for follow-up chat.
- The Chrome popup on HTTPS Chess.com computer boards distinguishes Play, Start, idle, active and finished states. Select a bot manually. For supervised play each confirmation forwards one click. For authorized bot play, select a bot at https://www.chess.com/play/computer, open NervoDive and press Jugar partida contra el bot once. Keep the popup open. Disable any competing controller first. Use a fresh game with your own pieces at the bottom. Escape or Detener stops the loop. Each Play/Start control is pressed at most once. Stockfish with a 2000 ms search budget uses the complete UCI history to enumerate legal replies. The agent checks the visible position after each move and stops on a mismatch, tab change, 240 plies or 20 minutes. There is no human game mode. No screenshots, page text or web positions are sent to the model. The popup must remain open. Reload the unpacked extension after upgrading.
- Regression tests: python tests/observe6.py uses an intercepted HTML fixture. Run tests/match6.py with python-chess to independently check a local game. tests/match7.py tests both colors with an intercepted computer board and shortened waits. Live Chess.com UI compatibility is unverified. Only use automation with written permission from Chess.com.

## Browser modules

Run /modules to list sites, /module chess to open the computer board and /module google or /module youtube to launch a site. /wiki and /github take a search query. The terminal does not see or operate existing tabs. To inspect the current tab click the NervoDive extension icon. This does not start a permanent local server.

For a new installation run register-browser.ps1 from this trusted build once under the Windows user who runs Google Chrome. Load the chrome directory as an unpacked extension from chrome://extensions. Chrome and the terminal must use the same Windows account. The per-user native host entry is HKCU/Software/Google/Chrome/NativeMessagingHosts/live.codevs.nervodive. The generated native-host.json is machine specific. Unregister only that key and remove the extension before moving or uninstalling this build. Reload the extension after changing its files.

The Chrome adapter uses activeTab and scripting on explicit request. Blood handles route classification, chess position conversion, engine invocation, summary formatting and search title deduplication. The extension does not send page text to an inference provider. Other sites use the generic page summary.


Chess hints require Stockfish 19 installed separately at %USERPROFILE%/.nervodive/stockfish/stockfish.exe. Only use on the Chess.com computer board. Choose the actual side to move. Castling, en passant and repetition history are unavailable. A depth-8 search must complete before timeout. No moves are entered. Stockfish is separate and is not distributed.

### Adding modules

Use /import C:\Users\YOUR_USERNAME\NervoDive\modules\estudio.blood for a local example. The basename becomes the alias. Confirm the preview and use /run estudio. The literal Blood subset accepts one to five distinct registered operations, canonical JSON string arrays without extra spaces, and optional [tema] queries. Use /forget estudio to remove it. Arbitrary downloaded native code is never loaded. New native capabilities require review and a rebuild. Add the site descriptor in src/modules.blood, an inspect_frame case and a tested Blood handler. Extend chrome/popup.js only for new page interactions. Keep frame payloads under 128 KiB and avoid passing credentials, full URLs or raw HTML.

Regression checks: blood test plus python tests/browser5.py from the installation directory with Python Playwright, Chromium, a registered native host. Python is test-only. Browser checks use an isolated temporary profile and synthetic inputs, not live accounts.

## Interactive agent

Use /tools to inspect actions and saved aliases. /learn alone asks for a name and a task. Try /learn youtube = abre YouTube or /learn musica = busca en YouTube [tema]. Press Enter at the name prompt to cancel. Playback is unavailable.

Interactive HTTP requests include a system message generated from the same registry used to validate actions. Codex receives equivalent instructions with the recent conversation over CLI stdin. The selected provider receives saved aliases and action types, without saved search arguments or previous versions. User messages and proposed actions can contain search terms. Keep secrets out of requests and aliases. The standalone ask and job commands have no desktop action loop.

Natural-language requests can result in up to five individually confirmed steps. The model receives local success status only. App launch acceptance does not verify window contents. Each step may use provider quota. On failure execution stops. Only confirmed operations from the fixed grammar can become persistent skills. No independent native plugins are generated.

## Local skills

Type /learn oficina = muestra la RAM y abre la calculadora. Review each step before answering si or no. You can also use /act followed by a request, or an imperative such as "abre la calculadora". Supported direct YouTube and Google requests retain their existing one-step handling.

* /skills lists local routines. /show oficina displays the source and preview.
* Type oficina or /run oficina to reuse it without a model call. Use /undo oficina to swap the two latest saved versions. /forget oficina removes both after confirmation.
* For variable searches, include [tema] in the requested search. The runtime asks for the subject before the preview and does not persist the supplied value. Literal search terms are stored locally in plain text. Never put secrets in them.
* CODEVS or another selected provider proposes a JSON vector. The program generates a restricted Blood function returning the literal vector. A small interpreter validates the entire function again on every load. No native code from the model is compiled or launched. The only permitted effects are displaying RAM and CPU information, launching blank Notepad or Calculator and sending queries to Google, GitHub, Wikipedia or YouTube. Windows launch acceptance does not verify page contents.
* Up to five steps per routine and 64 routines per Windows user. No shell, free-form URLs, external plugins, cloud synchronization or automatic retries of failed actions. One correction attempt for malformed model plans. Skills are stored in %LOCALAPPDATA%/NervoDive-skills-v1.json. A malformed file blocks learning until restored. Avoid concurrent edits from multiple instances.
* New learning uses the selected provider and can consume its quota. Running local skills still requires a provider selection at startup. Select 1 for offline reuse. Choose short distinctive aliases because bare words matching saved names open their preview.

## Browser searches

In interactive mode type 'abre YouTube y busca jazz suave', 'busca en YouTube jazz', '/youtube jazz', or '/web query'. Supported phrases open search results in the default browser. The browser sends the query to YouTube or Google. No playback or browsing of results is performed by NervoDive.

## Getting started

Open nervodive.exe. Select 1 for CODEVS Router or 2 for Codex. Type a message and press Enter. Use /provider to change providers, /new to clear the conversation, /system for local CPU and RAM information and /exit to quit. The chat keeps at most six turns in memory and clears them on provider changes. Codex starts a fresh ephemeral session per question.

Use /act followed by a request to classify a local action. The chosen provider sees the request. Calculator, Notepad and supported searches are available after a plan preview. SYSTEM reads CPU count and RAM locally. No provider response is evaluated as a command.

## Providers and commands

    nervodive providers
    nervodive codex-status
    nervodive system
    nervodive ask codevs < question.txt
    nervodive ask codex < question.txt
    nervodive ask openai MODEL < question.txt
    nervodive ask openrouter MODEL < question.txt
    nervodive ask ollama MODEL < question.txt
    nervodive ask lmstudio MODEL < question.txt
    nervodive job codevs < job.json

Examples use cmd.exe and UTF-8 input. CODEVS uses CODEVS_API_KEY or the existing per-user CodevsCLI DPAPI record. Default model qwen4-35b-a3b. OpenAI and OpenRouter use OPENAI_API_KEY and OPENROUTER_API_KEY respectively. Local endpoints use 127.0.0.1 ports 11434 and 1234. No automatic provider fallback. Codex uses the official CLI in read-only mode with user config ignored. Its login is separate from the OpenAI API.

Example job.json for trusted local callers

    {"id":"demo","host":"test","person":{"host":"test","name":"Ana","role":"Tester"},"title":"Add the numbers in notes","notes":"15 + 27"}

The job handler checks matching host fields for consistency. This is not caller authentication. Do not expose it as a service. Only this text schema is supported. Input is sent to the selected provider. No LAN40 schedule or existing agent is changed.

## Building

Use Blood 0.0.21, LLVM and the Windows SDK on x64. From this folder run blood test then blood build --release -o nervodive.exe. Sources are in src. No additional application language is required.

## Verification and limitations

Real synthetic requests succeeded on CODEVS Router and Codex. Ollama and LM Studio were tested with local protocol fixtures. OpenAI API and OpenRouter were checked for missing keys only. The transport buffers SSE until completion. This version does not implement continuous voice, general screen interpretation, arbitrary computer control or distributed scheduling. Uninstall by removing the shortcut and this app folder. Preserve your existing configuration.

See THIRD_PARTY_NOTICES.txt for third-party attribution and license terms.

## Timed computer play · 0.7.3

Automatic browser moves use Stockfish UCI go movetime 2000. One thread, 16 MiB hash and the per-game connection remain unchanged. The popup shows elapsed search time measured by the host and the last scored depth reported by Stockfish. Neither metric includes UI delays. Depth varies by position. The local /chess demo and manual hints are unchanged. Reload the extension after updating. Earlier latency results below describe the old depth-limited build.

## Browser engine lifetime · 0.7.2

Reload NervoDive in chrome://extensions after updating both the host and extension. Automatic computer matches use one connectNative port and one Stockfish process per match. A new match gets a fresh hash table. The legacy play-bot request and manual analysis are still independent. Version 0.7.2 used depth 7, one thread and 16 MiB hash. Each subsequent request must extend the verified history with the previous move and a legal reply. Stopping, leaving the page or losing the port ends the session.

Run tests/session_bench.py with a Python environment with python-chess. On a Ryzen 5 5600G three independent 11-turn trials using seeded legal replies compared the one-shot and persistent paths in randomized order on each position. The 30 subsequent turns had median 346.99 vs 3.27 ms and p95 384.32 vs 6.10 ms. First-turn medians were 367.88 vs 396.17 ms (3 samples). Total host latency was 11677.78 vs 1318.22 ms. Browser animation, input, and opponent delays excluded. 25/33 choices matched, all legal reply sets passed. Cached search state can change choices. This is not a playing strength test. tests/port72.py checks the installed native host using a temporary Chromium profile and the Stop button.
