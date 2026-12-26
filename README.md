# CHEZZ

**Chess. But not quite.**

A casual chess PWA for real friends. Exchange a private code, accept a request and challenge each other. No directories, matchmaking, bots, account forms, ratings or paid services. This variant includes hidden gameplay surprises. Agree to play casually and expect surprises from either side.

## Play

1. Open the same deployed site on two devices. Each player chooses a name and avatar. A browser profile keeps one identity. For one-computer testing use separate profiles or a regular and a private window.
2. Copy or share one player's code privately. Both players should leave the site open. The other enters the code, sends a request and waits for acceptance.
3. Challenge an online friend. Choose Unlimited, 5, 10 or 15 minutes per side. When accepted, colors are assigned at random. White plays first.
4. Tap a piece, then a legal destination, or drag it. Choose a piece for promotion. Keyboard users can Tab to the move input and submit notation such as e2e4, Nf3 or e7e8q. You can offer or decline a draw, resign or request a rematch.
5. A dropped connection pauses the game when detected. Reopen the same site on both original profiles. If you choose to leave a disconnected game its local copy is cleared without declaring a winner.

## Run on Windows

The local release includes a prebuilt dist folder. With Node.js 24 installed, double-click **START-CHEZZ.cmd**. It serves the build through a loopback-only HTTP server and opens the default browser. Keep that console open and use Ctrl+C to stop it. The launcher runs npm ci and npm run build only if the build is missing.

Do not double-click index.html. Module loading, service workers, the clipboard and the engine require an HTTP localhost origin or HTTPS. A localhost URL is only for that computer. Use Pages to share the app with others.

## Development

Use Node.js 24 and npm 11. From the project root run

```sh
npm ci
npm run dev
```

Use the URL printed by Vite. For a production check run

```sh
npm test
npm run build
npm run verify
npm run test:e2e
npm start
```

The browser suite uses two isolated Chrome contexts and a test signaling router. Application data travels through native PeerJS/WebRTC. Install Google Chrome before running it. The browser suite uses the built files at a controlled test origin by default. For testing a served build, set TEST_URL to its full address, including any trailing slash. To use the public PeerJS signaling service as well, set LIVE_SIGNALING=1. Test identities are random and only connect to each other.

On machines where UDP is blocked, npm run test:isolated builds a separate integration test site under test-results. It substitutes an in-memory transport for PeerJS and exercises the UI, storage, protocol, game rules and real Stockfish worker in two independent browsers. It cannot certify WebRTC or internet reachability. No test transport is included in the published app.

Run npm run build before npm run verify. Verification checks the computed asset paths, icons, WASM bytes and the install, activate and offline fetch handlers. Browser screenshots stay inside test-results and are ignored by Git.

## Free GitHub Pages deployment

1. Create an **empty public repository** named chezz in your GitHub account. Leave the initial README, license and .gitignore options unchecked.
2. In the repository open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**. Enable Actions in **Settings → Actions → General** if disabled.
3. Open a terminal in the project folder containing package.json and .github. Replace YOUR-USERNAME below, then publish the source with

```sh
git init -b main
git add .
git commit -m "Launch CHEZZ"
git remote add origin https://github.com/YOUR-USERNAME/chezz.git
git push -u origin main
```

4. Go to **Actions → Test and publish CHEZZ**. After the build and deploy jobs succeed, open the URL in the deploy job, normally https://YOUR-USERNAME.github.io/chezz/ . Send that URL to your friend.
5. Later pushes to main rerun the workflow. To retry from GitHub, open the workflow and choose **Run workflow** on main.

The workflow uses the Pages base path reported by actions/configure-pages and links to the exact published source commit. This supports a renamed repository, an account site and a custom domain. Do not check in node_modules, dist or public/generated. To reproduce a subpath build locally in PowerShell use

```powershell
$env:BASE_PATH = '/chezz/'
npm.cmd run build
npm.cmd run verify
npm.cmd start
```

Open http://127.0.0.1:4173/chezz/ . The launcher detects the base automatically. Keep the leading and trailing slashes on BASE_PATH. Other hosts should set VITE_SOURCE_URL to a public link for the exact corresponding source before building.

## Installation and offline use

Use Install in a supported browser or Share → Add to Home Screen on iPhone or iPad. Visit once online to let the service worker cache the shell, fonts, pieces and icons. The worker caches the large engine binary on first use. The game needs a network connection. Offline profiles and cached screens remain accessible. Close old tabs to activate a new app version.

## Architecture and limits

- React, TypeScript, Tailwind and Vite render the interface. Chessground handles board input. chess.js independently validates each move, including promotions, castling and en passant, and detects checkmate, stalemate, dead material, repetition and fifty moves. Casual games automatically end on three repetitions or fifty moves.
- PeerJS uses its public signaling service by default. WebRTC establishes reliable data channels. Signaling is not a mailbox. A request is only marked received after the remote client acknowledges it. There is no background delivery while the browser is closed.
- Messages are schema checked with Zod and scoped by protocol version, ID, game, action sequence and ply. Each side checks its assigned color and turn. The challenger sequences accepted actions and owns the clock. Its peer verifies the journal, rejects invented local moves, saves pending input and resubmits after synchronization. Both retain the current or latest match. Clocks can differ temporarily by network latency. A sudden crash can lose time since the last checkpoint.
- This is a friends-only trust model. A code is a random 60-bit locator, not proof of identity. Only share it with people you trust. Public peer data is the code, selected avatar and display name. Peers may see network addresses through WebRTC. Clearing site data loses your identity and friends. There is no central authority, password recovery, anti-cheat service or guaranteed outcome.
- The public signaling and relay services have no uptime guarantee. NAT, firewalls, VPNs or mobile background suspension can block a connection. Keep both tabs foregrounded or try another network. A free self-hosted PeerServer can be selected at build time with VITE_PEER_HOST, VITE_PEER_PORT (443 by default), VITE_PEER_PATH and VITE_PEER_SECURE. A JSON array in VITE_ICE_SERVERS overrides the default ICE configuration. Never put private credentials in Vite variables. A private TURN relay with expiring credentials requires infrastructure outside Pages.
- The engine is Stockfish.js 17.1 lite single-threaded WASM in its own Worker, using UCI. It runs only on the local device and has no clock or rules override. A bounded analysis is not a guarantee of victory. The source is public, so curious readers can discover the surprises.
- The build fetches a small CC0 tap from a pinned upstream commit. A restricted offline build uses the same public file at runtime. GitHub Actions requires the recording and bundles it locally.

## License

GPL-3.0-or-later. Read LICENSE and THIRD_PARTY.md. The deployed help dialog links to notices, source and the matching Stockfish.js source. Preserve those links, the build scripts, license texts and matching source when redistributing.
