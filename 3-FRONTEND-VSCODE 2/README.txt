╔═══════════════════════════════════════════════════════════════╗
║      SafeEvent AI — Frontend (VS Code Setup)                  ║
╚═══════════════════════════════════════════════════════════════╝

HOW TO OPEN IN VS CODE:
───────────────────────
1. Open VS Code
2. File → Open Folder → Select THIS folder (3-FRONTEND-VSCODE)
3. Open terminal: Terminal → New Terminal (or Ctrl+`)

INSTALL & RUN:
──────────────
1. In the terminal, run:
   npm install
   
2. Wait for dependencies to install (1-2 minutes)

3. Start the dev server:
   npm run dev

4. Open browser: http://localhost:5173

LOGIN CREDENTIALS:
──────────────────
| Role       | Email                      | Password  |
|------------|----------------------------|-----------|
| Admin      | admin@safeevent.in         | admin123  |
| Organizer  | organizer@safeevent.in     | org123    |
| Volunteer  | volunteer@safeevent.in     | vol123    |
| Staff      | staff@safeevent.in         | staff123  |

IMPORTANT NOTES:
────────────────
• Make sure the backend is running on port 8080 BEFORE logging in
• If backend is NOT running, login still works using fallback mock data
• The frontend connects to http://localhost:8080/api automatically
• Node.js 18+ is required
