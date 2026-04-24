# Student Collaborative Platform

A modern, Discord-inspired collaborative platform for students built with Next.js, React, and Tailwind CSS. Features a sleek teal-blue and gray color palette with dark-first design.

## Features

- 🌙 Dark-first design with light mode toggle
- 💬 Real-time chat interface with message history
- 📱 Direct messaging (DM) system for private conversations
- 📁 File sharing and management (PDF, DOCX, PPTX)
- 🎥 Enhanced voice/video meeting interface with camera grid
- 🤖 AI-powered study assistant
- 👥 Group management and member tracking
- 👤 User profile settings panel
- 🎨 Mini profile popups on member clicks
- 🔍 Discover and join new study groups
- ⚙️ Comprehensive user settings

## Getting Started

### Prerequisites

- Node.js 18+ installed
- npm, yarn, or pnpm package manager

### Installation

1. Clone or download this repository

2. Install dependencies:
\`\`\`bash
npm install
# or
yarn install
# or
pnpm install
\`\`\`

3. Run the development server:
\`\`\`bash
npm run dev
# or
yarn dev
# or
pnpm dev
\`\`\`

4. Open [http://localhost:3000](http://localhost:3000) in your browser

### First Time Setup

1. Navigate to the login page
2. Enter any username (this is a demo - no authentication required)
3. You'll be redirected to the main dashboard

## Project Structure

\`\`\`
├── app/
│   ├── page.tsx              # Main dashboard with tabs
│   ├── login/page.tsx        # Authentication stub
│   ├── group/[id]/page.tsx   # Individual group view
│   ├── note/[id]/page.tsx    # File preview page
│   ├── settings/page.tsx     # User settings page
│   └── discover/page.tsx     # Discover groups
├── components/
│   ├── left-nav.tsx          # Main navigation sidebar
│   ├── group-list.tsx        # Groups sidebar
│   ├── chat-window.tsx       # Group chat interface
│   ├── direct-messages.tsx   # DM list sidebar
│   ├── dm-chat-window.tsx    # DM chat interface
│   ├── files-tab.tsx         # File management
│   ├── meet-tab.tsx          # Enhanced meeting interface
│   ├── members-panel.tsx     # Members list with popups
│   ├── mini-profile-popup.tsx # User profile popup
│   ├── settings-panel.tsx    # Settings slide-in panel
│   ├── user-avatar.tsx       # Avatar with initials fallback
│   ├── ai-widget.tsx         # AI assistant widget
│   └── theme-provider.tsx    # Theme management
└── lib/
    └── dummy-data.ts         # Sample data (users, groups, messages, DMs)
\`\`\`

## Key Technologies

- **Next.js 15** - React framework with App Router
- **Tailwind CSS v4** - Utility-first styling with custom design tokens
- **shadcn/ui** - Component library
- **TypeScript** - Type safety
- **Local Storage** - Client-side state persistence

## Features Overview

### Chat & Direct Messages
- Group chat with message history
- Private 1-on-1 direct messaging
- User avatars with online/offline/away status
- Clickable usernames to view mini profiles
- File attachment support (UI)
- Emoji picker (UI)
- Real-time message composer

### User Profiles
- **Mini Profile Popup**: Click any user's name or avatar to see:
  - Profile picture with status indicator
  - Username and college
  - Bio/description
  - Quick "Message" button to start DM
- **Settings Panel**: Click your avatar to access:
  - Profile picture upload
  - Edit name, username, college, bio
  - Change password
  - Theme toggle (dark/light mode)
  - Save changes functionality

### Avatar System
- Automatic initials generation if no profile picture
- Color-coded gradient backgrounds (teal/blue variations)
- Status indicators (online/away/offline)
- Consistent sizing (sm/md/lg)

### Files
- Grid view of shared documents
- File type icons (PDF, DOCX, PPTX)
- Upload metadata (size, date, uploader)
- Preview and download actions

### Meet (Enhanced)
- **Lobby View**: Quick meeting creation and active channels
- **In-Call View**: 
  - Modern camera grid layout (2x2)
  - Floating control bar with smooth animations
  - Mute/unmute microphone
  - Toggle camera on/off
  - Screen sharing
  - Hang up button
  - Active status with pulsing glow effect
  - Participant names and status overlays

### AI Assistant
- Slide-over chat interface
- Document upload simulation
- Question answering
- Summary generation

### Theme System
- **Dark mode** (default) - Deep navy/gray backgrounds
- **Light mode** - Clean white/gray backgrounds
- **Teal-blue color palette** (#007B8F, #0097A7)
- Persistent preference storage
- Smooth transitions and animations

## Color Palette

The platform uses a professional teal-blue and gray color scheme:

- **Primary**: Teal (#007B8F, #0097A7)
- **Backgrounds**: Deep navy/gray in dark mode, light gray in light mode
- **Accents**: Cyan highlights
- **Status Colors**: Green (online), Yellow (away), Gray (offline)

## Customization

### Colors
Edit `app/globals.css` to customize the color palette. The theme uses CSS custom properties (design tokens) for easy theming:
- `--primary`: Main teal color
- `--accent`: Cyan accent color
- `--background`: Page background
- `--card`: Card/panel backgrounds
- And many more...

### Dummy Data
Modify `lib/dummy-data.ts` to change:
- Sample users and their profiles
- Groups and member counts
- Chat messages
- Direct messages
- Files and documents
- Friend lists

### Routes
Add new pages in the `app/` directory following Next.js App Router conventions.

## Responsive Design

- **Desktop (>768px)**: Full layout with all panels visible
- **Tablet/Mobile (<768px)**: Collapsible sidebars, stacked layout, touch-optimized

## Browser Support

- Chrome/Edge (latest)
- Firefox (latest)
- Safari (latest)

## Keyboard Shortcuts

- **Enter** in message input: Send message
- **Escape** when popup open: Close popup/modal

## Accessibility

- Semantic HTML elements
- ARIA labels on interactive elements
- Keyboard navigation support
- Focus indicators
- High contrast ratios for text
- Status indicators with color + text

## Notes

- This is a **frontend-only** prototype with no backend
- All data is stored in memory and resets on page refresh
- Authentication is simulated for demo purposes
- File uploads and AI responses are mocked
- Video calls are UI-only (no WebRTC)

## Future Enhancements

To make this production-ready, consider adding:
- Real authentication (NextAuth.js, Clerk)
- Database integration (PostgreSQL (Neon), MongoDB)
- Real-time features (WebSockets, Pusher)
- File storage (Vercel Blob, AWS S3)
- AI integration (OpenAI GPT-4, Anthropic Claude)
- WebRTC for actual video calls (Agora, Daily.co, Twilio)
- Push notifications
- Email notifications
- Search functionality
- Message reactions and threads
- File preview in-app
- Mobile apps (React Native)

## Development Tips

### Adding New Features
1. Create dummy data in `lib/dummy-data.ts`
2. Build component in `components/`
3. Import and use in pages
4. Update types as needed

### Styling Guidelines
- Use Tailwind utility classes
- Follow existing color token patterns
- Maintain 8px border radius for consistency
- Use smooth transitions (0.2-0.3s)
- Keep hover states subtle

### Component Patterns
- Use "use client" for interactive components
- Keep components small and focused
- Extract reusable UI into separate files
- Use TypeScript interfaces for props

## License

MIT License - feel free to use this project as a starting point for your own applications.

## Credits

Built with modern web technologies and inspired by Discord's excellent UX patterns.
