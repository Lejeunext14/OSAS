# OMSCSync Development Setup

## 🚀 Running the Development Server

### Option 1: Python (Recommended for vanilla HTML/JS)

```bash
cd /home/moon/Documents/DevLogs/Projects/OMSCSync

# Using the helper script
./.dev-server.sh

# Or directly
python3 -m http.server 8000 --bind 127.0.0.1
```

### Option 2: Alternative Ports

```bash
# Run on port 3000
python3 -m http.server 3000 --bind 127.0.0.1

# Run on port 5000
python3 -m http.server 5000 --bind 127.0.0.1
```

### Option 3: npx http-server

```bash
# Install if needed
npm install -g http-server

# Run
http-server -c-1 -o -p 8000
```

## 🔗 Access Points

Once the server is running at `http://localhost:8000`:

| Page                       | URL                                       | Purpose          |
| -------------------------- | ----------------------------------------- | ---------------- |
| **Login**                  | `http://localhost:8000/`                  | Main entry point |
| **Admin Dashboard**        | `http://localhost:8000/admin.html`        | Admin overview   |
| **Student Dashboard**      | `http://localhost:8000/student.html`      | Student view     |
| **Organization Dashboard** | `http://localhost:8000/organization.html` | Org view         |

## 🔐 Test Accounts

### Student Account

- **ID**: `ST903ABC123`
- **Password**: `password123`
- **Role**: Student

### Organization Account

- **ID**: `ORG777SYNC`
- **Password**: `password456`
- **Role**: Organization

### Admin Account

- **ID**: `ADM555SUPV`
- **Password**: `password789`
- **Role**: Admin (Supervisor)

## ✅ Verify CORS Issues Are Fixed

When running on `http://localhost:8000`, you should see:

- ✅ No CORS errors in browser console
- ✅ No "Module source URI not allowed" errors
- ✅ Login form loads and accepts input
- ✅ ES Modules import correctly
- ✅ Flowbite components (drawer, dropdown) work on mobile resize

## ⚠️ Production Deployment

### Current State (CDN-based)

```html
<script src="https://cdn.tailwindcss.com"></script>
<link
  href="https://cdnjs.cloudflare.com/ajax/libs/flowbite/2.3.0/flowbite.min.css"
  rel="stylesheet"
/>
```

⚠️ **Not recommended for production** (warning shown in console)

### For Production, Use:

1. **Tailwind CLI + PostCSS**

   ```bash
   npm install -D tailwindcss postcss autoprefixer
   npx tailwindcss init -p
   npm run build:css
   ```

2. **Vite for bundling** (recommended)

   ```bash
   npm install -D vite
   npm run build
   ```

3. **Static hosting** (Vercel, Netlify, GitHub Pages)
   - Deploy the `dist/` folder after building

## 🛠️ Developer Workflow

```bash
# 1. Start dev server
python3 -m http.server 8000

# 2. Open in browser (manual or CLI)
open http://localhost:8000    # macOS
xdg-open http://localhost:8000 # Linux

# 3. Edit files and refresh browser (auto-reload available with http-server -w)

# 4. Test all three role paths
#    - Student: Login as ST903ABC123
#    - Org: Login as ORG777SYNC
#    - Admin: Login as ADM555SUPV
```

## 🔍 Troubleshooting

| Error                              | Cause                         | Solution                                                         |
| ---------------------------------- | ----------------------------- | ---------------------------------------------------------------- |
| `CORS request not http`            | File:// protocol used         | Use `python3 -m http.server` instead of opening `.html` directly |
| `Module source URI is not allowed` | ES modules over file://       | Same solution — run HTTP server                                  |
| `cdn.tailwindcss.com not allowed`  | Content Security Policy issue | Only in production; dev server has no restrictions               |
| Drawer doesn't toggle              | Flowbite JS not loaded        | Check network tab; CSS and JS CDNs must load                     |
| Session persists after logout      | LocalStorage not cleared      | Run `localStorage.clear()` in console                            |

## 📊 Performance Notes

- **CSS**: Tailwind via CDN (~50KB gzipped) — fine for development
- **JS**: Flowbite via CDN (~20KB gzipped) — includes animations & interactions
- **App**: Vanilla JS, ~15KB total (auth, routing, tables)
- **Total**: ~85KB — fast enough for development

## 🎯 Next Steps

1. ✅ Run dev server: `python3 -m http.server 8000`
2. ✅ Open `http://localhost:8000`
3. ✅ Test login with provided credentials
4. ✅ Verify all three role dashboards work
5. 📋 Review the component audit: `.rpiv/artifacts/audits/component-usage-audit.md`
6. 🚀 Implement enhancements (modals, alerts, tabs)

---

**Happy developing! 🚀**
