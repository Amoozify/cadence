# Voskchat Cloudflare Realtime Hub

Deploy this Worker to move **100% of realtime presence, chat signals, typing indicators, read cursors, and WebRTC signaling** off Supabase Realtime and onto Cloudflare Durable Objects (zero Supabase Realtime egress).

## Deploy in 3 commands

```bash
cd cloudflare/realtime-worker
npx wrangler login
npx wrangler deploy
```

After deploy, Wrangler prints a URL like:
`https://voskchat-realtime.<your-subdomain>.workers.dev`

Set this environment variable in your frontend / hosting dashboard:

```env
VITE_REALTIME_WS_URL=wss://voskchat-realtime.<your-subdomain>.workers.dev/ws
```

## Security tip
Change `ALLOWED_ORIGINS` in `wrangler.toml` to your production domain(s) (comma-separated), e.g.:
```toml
ALLOWED_ORIGINS = "https://yourapp.com,https://www.yourapp.com"
```
